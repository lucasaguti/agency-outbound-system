# Phase 5 Build Step 08 — Pause/Unpause and Runtime Summary Services

## Code changes expected?

Yes.

## Purpose

Implement runtime controls and dashboard/workspace summary projection.

## Prerequisites

- Step 07 SendGrid dispatch service complete

## Supporting reference

Use:
- `reference/RUNTIME_SERVICE_CONTRACTS.md`
- `reference/VALIDATION_AND_STATE_RULES.md`

## Required implementation

Implement or extend:
- `CampaignPauseService`
- `CampaignRuntimeSummaryService`
- runtime inspection/query service if useful

## Required pause behavior

Pause:
- allowed only from `ACTIVE`
- set campaign status to `PAUSED`
- block new dispatch planning
- cancel or skip queued unsent jobs according to explicit policy
- allow already in-progress provider attempts to finish
- write `PAUSED` event
- refresh runtime summary

Unpause:
- allowed only from `PAUSED`
- set campaign status to `ACTIVE`
- resume planning from existing enrollments and schedule
- write `RESUMED` event
- refresh runtime summary

## Required summary behavior

Persist/refresh `CampaignRuntimeSummary` fields:
- ready candidate count
- active enrollment count
- queued dispatch count
- ready-to-send count
- sent count
- failed dispatch count
- latest launch record id
- latest activation record id
- latest planning run id

Refresh after:
- activation
- enrollment creation/update
- planning
- composition
- send attempts
- pause/unpause

## Out-of-scope guardrails

Do not implement:
- API routes
- UI
- replies
- Telegram alerts
- weekly replenishment

## Verification

Run:
- unit tests for pause/unpause and summary counts if possible
- typecheck
- build

## Stop point

Stop after pause/unpause and runtime summary services are implemented and verified.

## Final response requirements

Final response must include:
- files changed
- pause/unpause behavior
- summary fields implemented
- verification commands and results
- blockers/deviations
