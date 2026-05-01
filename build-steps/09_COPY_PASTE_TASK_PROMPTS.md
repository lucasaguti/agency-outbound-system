# Copy-Paste Task Prompts for Coding AI Agent — Phase 2

Use these prompts sequentially. Do not send later prompts until earlier work is complete and verified.

---

## Prompt 0 — Baseline audit

You are extending AgencyOS v2 Phase 1 into Phase 2 Campaign Substrate. First, inspect the repository and identify the existing framework, database/ORM, routing, auth middleware, service patterns, validation patterns, UI structure, and test commands. Run the existing Phase 1 checks. Do not change code yet except for harmless documentation notes if needed. Report the exact files/areas where Phase 2 models, services, APIs, and UI should be added.

---

## Prompt 1 — Add Phase 2 data models and migration

Add Phase 2 Campaign Substrate data models and enums using the repository's existing database/ORM conventions. Preserve Phase 1 auth/session tables and behavior. Add models for Playbook, Offer, SequencePreset, SequencePresetStep, Sequence, SequenceStep, Template, GeographicCoverage, GeographicCoverageRule, SendingIdentity, Campaign, CampaignDispatchSchedule, CampaignTemplateAssignment, and CampaignSubstrateSnapshot. Make campaign component ids nullable so draft campaigns can be saved before complete. Add relationships, indexes, timestamps, and defaults. Add migration and model tests. Do not add UI or runtime launch/candidate/dispatch/reply logic.

---

## Prompt 2 — Add validation contracts

Add validation schemas for all Phase 2 catalog, campaign, sequence, geography, sending identity, dispatch schedule, template assignment, and completeness inputs. Validation must support partial draft campaigns but enforce completeness rules when computing READY status. Reject out-of-scope runtime inputs. Add tests for validation errors and success cases.

---

## Prompt 3 — Implement catalog services

Implement admin-protected service-layer CRUD for Playbooks, Offers, Sequence Presets and Steps, Templates, Geographic Coverage and Rules, and Sending Identities. Use the existing Phase 1 request context/auth conventions. Include create, list, detail, update, and active/inactive behavior where applicable. Sending identities must support multiple records, deterministic default behavior, provider SENDGRID only, status, and verified flag. Do not call SendGrid or any external provider. Add service tests.

---

## Prompt 4 — Implement sequence resolution service

Implement SequenceResolutionService. It must copy active SequencePresetStep records from a selected SequencePreset into a campaign-owned Sequence and SequenceStep records, attach the resolved sequence to the campaign, and be safe to call repeatedly without duplicate active steps. It should reject presets with no active steps for completeness. Add tests for resolution, re-resolution, ordering, and missing/invalid preset behavior. Do not implement step-level copy generation or OpenAI logic.

---

## Prompt 5 — Implement dispatch schedule and template assignment services

Implement CampaignDispatchScheduleService and CampaignTemplateAssignmentService. Dispatch schedule must validate timezone, dispatch days, dailyDispatchTarget > 0, optional HH:mm send window fields, and derive activeDispatchDaysCount, weeklyRequiredCandidates, and targetPoolSize = round(weeklyRequiredCandidates * 1.2). Template assignments must support assigning active templates to a campaign and optionally to sequence steps that belong to that campaign's resolved sequence. Add tests. Do not create dispatch jobs or send emails.

---

## Prompt 6 — Implement campaign and substrate snapshot services

Implement CampaignService and CampaignSubstrateSnapshotService. CampaignService must create/edit draft campaigns, attach substrate components, call sequence resolution when sequencePresetId changes, call dispatch/template services as needed, recompute snapshot after changes, set status READY only when substrate completeness is COMPLETE, and downgrade READY back to DRAFT if completeness is lost. Snapshot must compute booleans for playbook, offer, sequence preset, resolved sequence, templates, geography, sending identity, dispatch schedule, and lane mode, plus detailsJson missing items. Add tests. Do not implement launch, pause, unpause, candidate, reply, Telegram, OpenAI, or SendGrid execution.

---

## Prompt 7 — Add protected API endpoints

Add admin-protected Phase 2 APIs using repository routing conventions. Implement CRUD APIs for catalogs and campaign APIs for dashboard, list, create, detail, update, dispatch schedule update, sequence resolution, template assignment, and substrate snapshot recomputation/read. All endpoints must require the existing Phase 1 admin session. Add API tests for auth, validation, not found, success, and absence of out-of-scope runtime endpoints.

---

## Prompt 8 — Build catalog UI

Build protected catalog UI pages for Playbooks, Offers, Sequence Presets, Templates, Geography, and Sending Identities. Each page should have list, empty state, create, detail/edit form, active/inactive state, loading state, validation messages, save/cancel, and success/error feedback. Sequence Preset detail must manage ordered steps. Geography detail must support NO_PREFERENCE and TARGETED modes, hide/disable rules for NO_PREFERENCE, and show helper text that geography will not affect campaign behavior. Sending Identity detail must show status/default/verified fields and must not call SendGrid.

---

## Prompt 9 — Build campaign dashboard

Replace the Phase 1 placeholder `/app` landing content with the Phase 2 campaign dashboard. The dashboard must show total campaigns, draft campaigns, ready campaigns, sending identity status summary, and a campaign table with campaign name, status, lane mode, playbook, offer, sequence preset, geography, sending identity status, daily dispatch target, dispatch days, and substrate completeness. It should have a create campaign action. Hide or disable launch, pause/unpause, CSV upload, candidate tests, replies, Telegram, and dispatch runtime controls.

---

## Prompt 10 — Build campaign workspace

Build `/app/campaigns/new` and `/app/campaigns/:id` as the central campaign substrate workspace. It must support campaign basics, lane mode, dispatch schedule, required component selectors, sequence preset selection, sequence preview/resolution state, template assignment, geography selection, sending identity summary/link, and substrate completeness with missing items and next actions. Allow partial draft saves. Show complete/incomplete state clearly. Do not add launch button, candidate panel, CSV upload, pool preview, reply window, or runtime controls.

---

## Prompt 11 — Final verification and cleanup

Run all build, lint, typecheck, unit, integration, and UI tests. Manually smoke test seeded admin login, catalog creation, draft campaign creation, component attachment, sequence resolution, dispatch schedule calculations, template assignment, geography no preference behavior, active verified sending identity completeness, campaign READY transition, dashboard display, and absence of launch/runtime/candidate/reply/provider execution. Fix any regressions. Provide a concise implementation summary and list of files changed.
