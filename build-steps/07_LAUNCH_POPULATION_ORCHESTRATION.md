# Phase 4 Build Step 07 — Launch Population Orchestration

## Code changes expected?

Yes.

## Purpose

Wire Lane A, Lane B, DUAL, dedupe, insertion, and population records into a single launch-time population orchestration service.

## Prerequisites

- Step 06 pool dedupe and insertion services complete and verified

## Supporting reference

Use:
- `reference/PIPELINE_SERVICE_CONTRACTS.md`

## Required implementation

Add or extend a launch-time orchestration method in `CandidatePoolPopulationService` or a narrow orchestration service if the repo pattern prefers it.

### Required flow

For a campaign:

1. Verify authenticated admin context is provided by caller/service boundary.
2. Verify campaign status is `LAUNCHED`.
3. Verify latest accepted `CampaignLaunchRecord` exists.
4. Prevent accidental duplicate launch population for the same accepted launch record unless an explicit retry path exists.
5. Branch by campaign lane mode:
   - `A`: run Lane A only
   - `B`: run Lane B only
   - `DUAL`: run Lane A and Lane B
6. For DUAL:
   - normalize both lanes independently
   - dedupe within each lane
   - dedupe across the combined candidate set
   - dedupe against existing pool
7. Insert candidates into `OutboundCandidate`.
8. Create `CandidatePoolPopulationRecord`.
9. Update `CampaignCandidatePoolSummary`.
10. Create/update `CampaignPoolTarget`.
11. Return pipeline result payload.

### Error/partial behavior

If one lane succeeds and another fails in DUAL:
- preserve run records
- mark failed lane run `FAILED`
- mark population outcome `PARTIAL` where supported by service return shape/source run statuses
- do not hide partial insertion counts

### Idempotency

If launch population has already completed for the latest accepted launch record:
- do not insert duplicates
- return existing/latest status unless explicit retry is implemented

### Status semantics

Do not set campaign `ACTIVE`.

Keep campaign `LAUNCHED` after population completes.

## Out-of-scope guardrails

Do not implement:
- API routes
- UI
- dispatch jobs
- SendGrid dispatch
- weekly replenishment
- reply/Telegram behavior

## Verification

Run:
- typecheck
- orchestration tests for A/B/DUAL if feasible
- duplicate population guard test if feasible
- test that campaign remains `LAUNCHED`, not `ACTIVE`

## Stop point

Stop after orchestration is implemented and verified.

## Final response requirements

Final response must include:
- files changed
- orchestration behavior implemented
- idempotency/duplicate handling
- DUAL behavior
- verification commands run and results
- blockers/deviations
