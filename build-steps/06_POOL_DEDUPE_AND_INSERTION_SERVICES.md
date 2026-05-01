# Phase 4 Build Step 06 — Pool Dedupe and Insertion Services

## Code changes expected?

Yes.

## Purpose

Implement deterministic dedupe, pool insertion, population records, and pool summary updates.

## Prerequisites

- Step 05 Lane B service complete and verified

## Supporting reference

Use:
- `reference/PIPELINE_SERVICE_CONTRACTS.md`
- `reference/DOMAIN_SCHEMA_CONTRACT.md`

## Required implementation

Add or extend:
- `CandidateDedupeService`
- `CandidatePoolPopulationService`
- `CampaignPipelineStatusService` if helpful for summary assembly

### Dedupe behavior

Implement two stages:

1. `WITHIN_RUN`
   - remove or reject duplicate candidates within a source run or batch
   - persist `CandidateDedupeDecision`

2. `CROSS_POOL`
   - check existing `OutboundCandidate` rows for the same campaign/fingerprint
   - reject/merge/suppress according to simple deterministic policy
   - persist `CandidateDedupeDecision`

Default Phase 4 decision policy:
- `INSERT` for first clean candidate
- `REJECT` when duplicate cannot be merged safely
- `MERGE` only if the repo already has a clear merge pattern; otherwise avoid merge complexity

### Candidate insertion behavior

For each normalized candidate:

1. validate insertion shape
2. compute fingerprint
3. run within-run dedupe
4. run cross-pool dedupe
5. insert clean candidate as `OutboundCandidate` with status `READY`
6. record rejected/suppressed candidates through dedupe decisions and counts

### Pool summary behavior

Create/update `CampaignCandidatePoolSummary`:
- `pendingCount`
- `readyCount`
- `rejectedCount`
- `suppressedCount`
- `latestPopulationRecordId`
- `updatedAt`

### Population record behavior

Create `CandidatePoolPopulationRecord` for launch-time population outcomes.

Fields must include:
- campaign id
- campaign launch record id
- launched lane mode snapshot
- lane A run id if applicable
- lane B run id if applicable
- total inserted/rejected/suppressed counts
- completed timestamp when complete

### CampaignPoolTarget behavior

Create or update `CampaignPoolTarget` from the campaign dispatch schedule:

```ts
weeklyRequiredCandidates = dailyDispatchTarget * activeDispatchDaysCount
targetPoolSize = Math.round(weeklyRequiredCandidates * 1.2)
```

Do not schedule replenishment yet.

## Out-of-scope guardrails

Do not implement:
- launch orchestration endpoint
- UI
- weekly replenishment
- dispatch jobs
- candidate approval/rejection editing
- `ACTIVE` transition

## Verification

Run:
- typecheck
- unit tests for fingerprint/dedupe
- service tests for duplicate suppression/rejection if feasible
- service tests for pool summary counts if feasible

## Stop point

Stop after dedupe/insertion/summary services are implemented and verified.

## Final response requirements

Final response must include:
- files changed
- dedupe policy implemented
- insertion/pool summary behavior
- verification commands run and results
- blockers/deviations
