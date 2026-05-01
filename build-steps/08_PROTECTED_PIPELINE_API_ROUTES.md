# Phase 4 Build Step 08 — Protected Pipeline API Routes

## Code changes expected?

Yes.

## Purpose

Expose Phase 4 candidate pipeline, pool summary, candidate preview, source run, raw input, and dedupe diagnostics through admin-protected APIs.

## Prerequisites

- Step 07 launch population orchestration complete and verified

## Supporting reference

Use:
- `reference/API_CONTRACTS.md`

## Required implementation

Add or extend protected API routes:
- `POST /api/campaigns/:id/run-launch-population`
- `GET /api/campaigns/:id/pipeline-status`
- `GET /api/campaigns/:id/candidates`
- `GET /api/campaigns/:id/pool-summary`
- `GET /api/campaigns/:id/source-runs`
- `GET /api/source-runs/:id/raw-inputs`
- `GET /api/source-runs/:id/dedupe-decisions`
- `GET /api/source-runs/:id/normalized-candidates`

Use repo route conventions if paths differ, but preserve semantics.

### Auth and authorization

Every route must require:
- authenticated session
- ADMIN role

### API behavior

`POST /run-launch-population`:
- calls Step 07 orchestration
- returns population record, source run summaries, and pool summary
- does not create dispatch jobs
- does not send email
- does not set campaign `ACTIVE`

Read routes:
- use pagination where data can be large
- support candidate filtering by status and lane where feasible
- return structured error responses

### Error behavior

Return structured errors for:
- unauthenticated/unauthorized
- campaign not found
- campaign not launched
- missing accepted launch record
- missing CSV/discovery inputs
- provider/web-search blocked
- duplicate population request
- run failure/partial completion

## Out-of-scope guardrails

Do not implement UI in this step.

Do not implement dispatch runtime behind these routes.

## Verification

Run:
- typecheck
- API tests if available
- auth-protection tests where feasible
- launch population API tests for blocked and success paths where feasible

## Stop point

Stop after API routes are implemented and verified.

## Final response requirements

Final response must include:
- files changed
- routes added/extended
- auth protection confirmation
- verification commands run and results
- blockers/deviations
