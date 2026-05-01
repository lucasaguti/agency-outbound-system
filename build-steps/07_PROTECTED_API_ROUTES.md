# Phase 3 Build Step 07 — Protected API Routes

## Code changes expected?

Yes.

## Purpose

Expose Phase 3 workspace, lane-input, readiness, and launch services through admin-protected APIs.

## Prerequisites

- Step 06 launch record/audit services complete and verified

## Required implementation

Add or extend protected routes:
- `GET /api/campaigns/:id/workspace`
- `PATCH /api/campaigns/:id/basics`
- `PATCH /api/campaigns/:id/components`
- `PATCH /api/campaigns/:id/lane-inputs`
- `GET /api/campaigns/:id/readiness`
- `POST /api/campaigns/:id/validate-readiness`
- `POST /api/campaigns/:id/launch`
- `GET /api/campaigns/:id/launch-records`

Use repo route naming conventions if they differ, but preserve the API semantics.

### Auth and authorization

Every route must require:
- authenticated session
- ADMIN role

### Error behavior

Return structured errors for:
- unauthenticated/unauthorized
- campaign not found
- validation failure
- readiness blocked
- duplicate launch attempt
- provider capability blocked

## Out-of-scope guardrails

Do not implement UI in this step.

Do not implement candidate execution or dispatch runtime behind launch routes.

## Verification

Run:
- typecheck
- API tests if available
- auth-protection tests where feasible
- launch endpoint blocked/accepted tests where feasible

## Stop point

Stop after API routes are implemented and verified.

## Final response requirements

Final response must include:
- files changed
- routes added/extended
- auth protection confirmation
- verification commands run and results
- blockers/deviations
