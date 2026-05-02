# Phase 5 Build Step 09 — Protected Runtime API Routes

## Code changes expected?

Yes.

## Purpose

Expose Phase 5 runtime services through protected admin-only API routes.

## Prerequisites

- Step 08 pause/unpause and runtime summary services complete

## Supporting reference

Use:
- `reference/API_CONTRACTS.md`

## Required implementation

Add or extend protected API routes:
- `POST /api/campaigns/:id/launch`
- `GET /api/campaigns/:id/runtime`
- `POST /api/campaigns/:id/pause`
- `POST /api/campaigns/:id/unpause`
- `GET /api/campaigns/:id/dispatch-jobs`
- `GET /api/campaigns/:id/enrollments`
- `GET /api/dispatch-jobs/:id`

If equivalent route conventions already exist, follow repo conventions rather than forcing exact file names.

## Required behavior

All routes must:
- require authenticated admin
- validate campaign ownership/access according to current single-admin model
- return clear errors for invalid states
- not leak provider secrets
- use service layer, not duplicate business logic inside route handlers

Launch endpoint:
- extend existing Phase 3 behavior if already present
- queue activation rather than only creating a launch record

Runtime endpoint:
- return campaign runtime summary and latest launch/activation/planning state

Pause/unpause endpoints:
- use `CampaignPauseService`

Dispatch inspection endpoints:
- return dispatch jobs, artifacts, attempts, events, enrollments as appropriate

## Out-of-scope guardrails

Do not implement:
- UI
- public endpoints
- reply APIs
- Telegram APIs
- weekly replenishment APIs

## Verification

Run:
- API route tests where possible
- typecheck
- build
- auth regression checks

## Stop point

Stop after API routes are implemented and verified.

## Final response requirements

Final response must include:
- files changed
- routes added/updated
- auth behavior confirmed
- verification commands and results
- blockers/deviations
