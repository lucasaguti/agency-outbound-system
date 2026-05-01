# Sequential Build Plan — Phase 2

Implement in the following order. Do not proceed to a later step if the current step breaks Phase 1 auth, boot, health, or tests.

## Step 0 — Confirm Phase 1 baseline

Goal: prove the existing auth shell still works before touching substrate.

Tasks:

- Run existing install/build/lint/test commands.
- Confirm seeded admin login works.
- Confirm `/app` is protected.
- Confirm `/api/auth/session`, `/api/me`, `/api/health`, and `/api/preflight` still work.
- Identify repository conventions for database models, migrations, validation, services, API routes, UI routing, and tests.

Exit criteria:

- Phase 1 behavior passes.
- Coding agent knows where to add models, services, APIs, and UI.

## Step 1 — Add enums and database models

Goal: add the Phase 2 schema without UI.

Add repository-native equivalents of:

- `CampaignStatus`
- `CampaignLaneMode`
- `GeographyMode`
- `SendingIdentityStatus`
- `TemplateChannel`
- `SubstrateCompletenessStatus`
- `Playbook`
- `Offer`
- `SequencePreset`
- `SequencePresetStep`
- `Sequence`
- `SequenceStep`
- `Template`
- `GeographicCoverage`
- `GeographicCoverageRule`
- `SendingIdentity`
- `Campaign`
- `CampaignDispatchSchedule`
- `CampaignTemplateAssignment`
- `CampaignSubstrateSnapshot`

Exit criteria:

- Migrations apply cleanly.
- Existing Phase 1 data remains intact.
- Model relationships compile.
- Basic model/unit tests pass.

## Step 2 — Add validation schemas

Goal: create explicit input validation shared by services/API/UI where possible.

Implement validation for:

- catalog create/update inputs
- sequence preset steps
- geography rules
- sending identity status/default flags
- campaign basics
- dispatch schedule
- template assignment
- substrate completeness

Exit criteria:

- Invalid catalog and campaign payloads produce stable errors.
- No launch/candidate/runtime payloads are accepted.

## Step 3 — Implement catalog services

Goal: substrate catalog CRUD behind admin-only service seams.

Implement:

- `PlaybookService`
- `OfferService`
- `SequencePresetService`
- `TemplateService`
- `GeographicCoverageService`
- `SendingIdentityService`

Required behavior:

- list/search active and inactive records
- create
- read detail
- update
- deactivate/reactivate where applicable
- preserve created/updated timestamps
- use existing admin request context

Exit criteria:

- Services are unit-tested.
- No service invokes SendGrid, OpenAI, Telegram, candidate, reply, or dispatch execution.

## Step 4 — Implement sequence resolution

Goal: copy a selected `SequencePreset` into a campaign-owned `Sequence`.

Implement `SequenceResolutionService`:

- Given `campaignId` and `sequencePresetId`, create/update a campaign-owned `Sequence`.
- Copy active preset steps into `SequenceStep` records.
- Preserve `stepNumber`, `name`, `waitDaysAfterPrevious`, and active state.
- Allow `templateId` to remain null until assignment.
- Ensure resolved sequence has at least one active step to satisfy completeness.

Exit criteria:

- Preset with steps resolves into campaign sequence.
- Changing selected preset can re-resolve safely according to repository conventions.
- Resolution is idempotent enough for repeated saves.

## Step 5 — Implement campaign schedule calculations

Goal: store dispatch schedule substrate and derived values.

Implement `CampaignDispatchScheduleService`:

- Validate `dailyDispatchTarget > 0`.
- Validate at least one dispatch day.
- Compute `activeDispatchDaysCount` from unique dispatch days.
- Compute `weeklyRequiredCandidates = dailyDispatchTarget * activeDispatchDaysCount`.
- Compute `targetPoolSize = round(weeklyRequiredCandidates * 1.2)`.
- Store timezone and optional `sendWindowStart`/`sendWindowEnd` as data only.

Exit criteria:

- Schedule is persisted.
- Derived fields are correct and tested.
- No dispatch jobs are generated.

## Step 6 — Implement campaign service

Goal: create/edit campaign drafts and attach substrate components.

Implement `CampaignService`:

- create draft campaign
- update campaign basics
- attach playbook
- attach offer
- attach sequence preset and resolve sequence
- attach geographic coverage
- attach sending identity
- attach dispatch schedule
- assign templates
- update status to `READY` only when substrate completeness is complete
- downgrade to `DRAFT` if required substrate becomes incomplete

Exit criteria:

- Draft campaigns can be created with partial substrate.
- Complete campaigns become `READY`.
- Incomplete campaigns stay or return to `DRAFT`.
- No `LAUNCHED`, `ACTIVE`, or `PAUSED` transitions are implemented as actions.

## Step 7 — Implement substrate snapshot service

Goal: compute and persist a consistent dashboard/workspace completeness view.

Implement `CampaignSubstrateSnapshotService`:

- Compute booleans:
  - `playbookPresent`
  - `offerPresent`
  - `sequencePresetPresent`
  - `sequenceResolved`
  - `templatesPresent`
  - `geographicCoveragePresent`
  - `sendingIdentityPresent`
  - `dispatchSchedulePresent`
  - `laneModePresent`
- Compute `completenessStatus`.
- Include missing item details in `detailsJson`.
- Recompute after campaign save and after related assignment changes.

Exit criteria:

- Dashboard can read one stable completeness object.
- Missing items are visible and actionable.

## Step 8 — Implement protected API endpoints

Goal: expose Phase 2 services behind admin-only APIs.

Use repository-native routing conventions. Suggested REST shape appears in `04_API_CONTRACTS.md`.

Exit criteria:

- All endpoints require authenticated ADMIN session.
- Invalid sessions return 401.
- Validation errors return stable 400/422 responses.
- Not-found records return 404.
- No runtime/launch/candidate endpoints exist.

## Step 9 — Implement catalog UI

Goal: let admin manage substrate catalogs.

Build list/detail/create/edit pages for:

- Playbooks
- Offers
- Sequence Presets and steps
- Templates
- Geography and rules
- Sending Identities

Exit criteria:

- Each catalog page supports list, create, edit, active/inactive status, validation messages, loading state, error state, and save/cancel.

## Step 10 — Implement campaign dashboard at `/app`

Goal: replace Phase 1 placeholder landing content with campaign substrate dashboard.

Dashboard shows:

- total campaigns
- draft campaigns
- ready campaigns
- sending identity status summary
- campaign table with completeness

Exit criteria:

- `/app` is the first page after login.
- Campaign table shows substrate fields.
- Runtime controls are hidden or disabled.

## Step 11 — Implement campaign workspace

Goal: central campaign create/edit workspace.

Routes:

- `/app/campaigns/new`
- `/app/campaigns/:id`

Sections:

1. Campaign basics
2. Required launch components
3. Substrate completeness

Exit criteria:

- Admin can create a draft and save partial progress.
- Admin can attach all required substrate.
- Sequence preview/resolution is visible.
- Completeness changes from incomplete to complete.
- No launch button, candidate test panel, CSV upload, or pool preview appears.

## Step 12 — Add acceptance tests and final verification

Goal: prove Phase 2 complete without scope creep.

Run:

- model tests
- service tests
- API tests
- UI route tests
- build/lint/typecheck
- manual smoke test as seeded admin

Exit criteria:

- All acceptance checks in `08_ACCEPTANCE_TESTS_AND_VERIFICATION.md` pass.
- Phase 1 behavior still works.
- Phase 2 substrate behavior works.
- Out-of-scope features are absent or disabled.
