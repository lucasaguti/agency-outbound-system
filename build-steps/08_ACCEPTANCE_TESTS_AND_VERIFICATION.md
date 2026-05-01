# Acceptance Tests and Verification — Phase 2

Run the repository's standard commands for install, lint, typecheck, unit tests, integration tests, UI tests, and build.

## Phase 1 regression checks

Before and after Phase 2 implementation:

- seeded admin can log in
- logout revokes/clears session
- `/api/auth/session` works
- `/api/me` works
- unauthenticated `/app` redirects to `/login`
- `/api/health` works
- `/api/preflight` works
- provider config placeholders still report without blocking shell usage

## Data/model tests

Verify:

- new migrations apply cleanly
- Phase 1 auth/session data remains intact
- campaign component relationships are valid
- sequence preset step numbers are unique per preset
- sequence step numbers are unique per sequence
- sending identity default behavior is deterministic
- nullable campaign component ids allow draft creation

## Catalog service tests

For each catalog:

- create valid record
- reject missing name/required fields
- update record
- list records
- read detail
- activate/deactivate where applicable
- require authenticated admin context

Catalogs:

- Playbook
- Offer
- SequencePreset
- Template
- GeographicCoverage
- SendingIdentity

## Sequence tests

Verify:

- preset with active steps resolves into campaign sequence
- copied steps preserve order, wait days, name, and active state
- preset with no active steps cannot satisfy sequence completeness
- re-resolving does not duplicate active steps
- changing preset updates campaign-owned sequence safely

## Geography tests

Verify:

- `NO_PREFERENCE` coverage satisfies geography completeness
- `NO_PREFERENCE` rejects targeted rules or removes them according to chosen behavior
- `TARGETED` accepts valid rules
- targeted rule with no location fields is rejected
- geography does not trigger candidate/dispatch filtering in Phase 2

## Sending identity tests

Verify:

- valid identity can be created
- invalid email rejected
- provider must be `SENDGRID`
- `ACTIVE + isVerified=true` satisfies completeness
- `DRAFT`, `DISABLED`, `INVALID`, or unverified identity does not satisfy completeness
- no SendGrid network call is made

## Dispatch schedule tests

Verify:

- `dailyDispatchTarget` must be > 0
- at least one dispatch day required
- duplicate days are deduped or rejected deterministically
- activeDispatchDaysCount is correct
- weeklyRequiredCandidates is correct
- targetPoolSize is `round(weeklyRequiredCandidates * 1.2)`
- no dispatch jobs are created

## Campaign service tests

Verify:

- create draft with name and lane mode
- draft remains incomplete with missing substrate
- attach playbook
- attach offer
- attach sequence preset and resolve sequence
- attach geography
- attach active verified sending identity
- create dispatch schedule
- assign active template
- snapshot becomes COMPLETE
- campaign status becomes READY
- removing a required component downgrades status to DRAFT
- no launch/pause/unpause actions exist

## API tests

Verify for each protected endpoint:

- unauthenticated request returns 401
- invalid payload returns 400/422
- missing record returns 404
- successful mutation returns expected DTO
- no out-of-scope endpoints are active

Specifically ensure these do not exist as working APIs:

- `POST /api/campaigns/:id/launch`
- `POST /api/campaigns/:id/pause`
- `POST /api/campaigns/:id/unpause`
- `POST /api/campaigns/:id/candidates/import`
- `POST /api/campaigns/:id/candidates/discover`
- `POST /api/campaigns/:id/candidate-tests`
- `POST /api/dispatch/jobs`
- `POST /api/replies`
- `POST /api/telegram/notify`
- `POST /api/sendgrid/send`

## UI/manual smoke tests

As seeded admin:

1. Log in.
2. Confirm `/app` opens dashboard.
3. Confirm dashboard empty state appears if no campaigns.
4. Create playbook.
5. Create offer.
6. Create sequence preset with at least one step.
7. Create email template.
8. Create geography coverage with `NO_PREFERENCE` and confirm helper text.
9. Create active verified sending identity.
10. Create campaign draft.
11. Add lane mode, schedule, playbook, offer, sequence preset, template, geography, sending identity.
12. Confirm sequence preview appears.
13. Confirm completeness changes to COMPLETE.
14. Confirm campaign appears as READY on dashboard.
15. Confirm no launch, pause/unpause, CSV upload, candidate test, reply, or Telegram action is available.

## Final signoff checklist

- [ ] Phase 1 auth still works.
- [ ] All Phase 2 models exist.
- [ ] All substrate services exist.
- [ ] All protected APIs require admin auth.
- [ ] Catalog UI is usable.
- [ ] Dashboard is campaign substrate dashboard.
- [ ] Campaign workspace supports partial drafts.
- [ ] Sequence preset resolves to campaign sequence.
- [ ] Dispatch schedule derived values are correct.
- [ ] Completeness snapshot is accurate.
- [ ] Complete campaign becomes READY.
- [ ] Incomplete campaign remains or returns to DRAFT.
- [ ] No launch/runtime/candidate/reply/provider execution exists.
- [ ] Build/lint/typecheck/tests pass.
