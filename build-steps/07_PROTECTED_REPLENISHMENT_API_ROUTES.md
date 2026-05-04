# AgencyOS v2 Phase 6 — Weekly Replenishment

This file is part of an additive coding-agent handoff pack. Phase 6 assumes Phases 1–5 are already implemented and verified.

Core Phase 6 rule: implement weekly lane-B replenishment for ACTIVE B/DUAL campaigns only. Do not implement replies, Telegram, candidate tests, multi-campaign launch, manual top-up experimentation, or dynamic replenishment tuning.


# 07 — Protected Replenishment API Routes

## Expected code changes

Yes.

## Purpose

Expose admin-only replenishment inspection APIs and optional retry behavior.

## API routes to implement

Use the repo's existing routing conventions.

### GET /api/campaigns/:id/replenishment

Return:

- replenishment enabled state
- profile summary
- latest evaluation
- latest run
- pool sufficiency snapshot
- next scheduled weekly anchor

### GET /api/campaigns/:id/replenishment-runs

Return paginated run history:

- week
- status
- requested count
- inserted count
- rejected count
- suppressed count
- skip/failure reason
- completed time

### GET /api/replenishment-runs/:id

Return:

- evaluation snapshot
- run status
- linked source run
- linked normalization run
- population record
- counts
- failure/skip reason

### GET /api/campaigns/:id/pool-sufficiency

Return:

- ready candidate count
- weekly required candidates
- target pool size
- deficit
- sufficiency status
- computed timestamp

### POST /api/campaigns/:id/replenishment/retry

Optional. Implement only if retry semantics are straightforward with existing background job infrastructure.

If implemented, restrict to retrying the latest failed run. Do not support arbitrary manual top-up counts.

## Auth requirements

Every route must be admin-only and use the existing Phase 1 auth/session/request context.

## Response shape guidance

Prefer structured payloads that UI can render directly:

```json
{
  "profile": { "isEnabled": true, "applicableLaneSource": "B" },
  "sufficiency": { "readyCandidateCount": 36, "targetPoolSize": 48, "deficitCount": 12, "status": "BELOW_TARGET" },
  "latestEvaluation": { "eligibilityStatus": "ELIGIBLE", "skipReason": null },
  "latestRun": { "status": "QUEUED", "requestedCandidateCount": 12 },
  "nextScheduledAt": "2026-05-11T00:05:00-04:00"
}
```

## Do not

- Do not expose unauthenticated replenishment data.
- Do not allow lane switching through these APIs.
- Do not implement manual arbitrary top-ups.
- Do not add candidate approval/rejection editing.

## Tests

Add route tests for:

- unauthorized access rejected
- admin access succeeds
- lane A returns not applicable
- B/DUAL returns replenishment summary
- failed run details returned
- optional retry only allowed on failed runs

## Stop point

Stop after API routes and tests pass.

## Required final response

Include:

- files changed
- routes added
- response shapes
- tests added
- verification commands/results
