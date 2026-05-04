# AgencyOS v2 Phase 6 — Weekly Replenishment

This file is part of an additive coding-agent handoff pack. Phase 6 assumes Phases 1–5 are already implemented and verified.

Core Phase 6 rule: implement weekly lane-B replenishment for ACTIVE B/DUAL campaigns only. Do not implement replies, Telegram, candidate tests, multi-campaign launch, manual top-up experimentation, or dynamic replenishment tuning.


# 06 — Lane-B Replenishment Pipeline Integration

## Expected code changes

Yes.

## Purpose

Wire weekly replenishment runs into the existing Phase 4 lane-B identification, normalization, dedupe, and pool insertion pipeline.

## Required integration

When a `WeeklyReplenishmentRun` is executable:

1. Mark run `RUNNING` and set `startedAt`.
2. Load campaign, profile, discovery config, geography, and provider capability state.
3. Verify campaign is still eligible.
4. Create `CandidateSourceRun` with:
   - `laneSource = B`
   - `type = WEEKLY_REPLENISHMENT`
   - `requestedCandidateCount = run.requestedCandidateCount`
   - `llmModelUsed = gpt-5.4`
   - `webSearchEnabledSnapshot = true`
5. Use existing lane-B identification service.
6. Create/store raw inputs if Phase 4 supports raw inputs.
7. Normalize into the shared candidate shape.
8. Dedupe within run and against pool using Phase 4 dedupe rules.
9. Insert READY candidates into pool through existing pool insertion service.
10. Update pool summary and sufficiency snapshot.
11. Update `WeeklyReplenishmentRun` counts and status.
12. Link:
    - `laneBSourceRunId`
    - `laneBNormalizationRunId`
    - `populationRecordId`

## DUAL invariant

For DUAL campaigns, weekly replenishment uses lane B only.

Never reprocess CSV on a weekly schedule.

## CandidatePoolPopulationRecord

If the repo has `CandidatePoolPopulationRecord`, record weekly population distinctly from launch population:

```text
populationType = WEEKLY_REPLENISHMENT
```

## Geography behavior

- `NO_PREFERENCE`: do not add geography constraints.
- `TARGETED`: pass targeted geography as discovery constraints.

## Failure behavior

On failure:

- mark `WeeklyReplenishmentRun.status = FAILED`
- persist `failureReason`
- mark associated background job failed if applicable
- do not partially hide source/normalization evidence
- preserve partial counts if available

## Do not

- Do not add Lane-A weekly source runs.
- Do not add reply/Telegram behavior.
- Do not add manual top-up UI.
- Do not alter Phase 4 launch-time pipeline semantics.

## Tests

Add tests for:

- B replenishment creates B weekly source run
- DUAL replenishment creates only B weekly source run
- CSV is not reprocessed
- web search disabled blocks execution
- inserted/rejected/suppressed counts are stored
- failure path records status and reason

## Stop point

Stop after lane-B replenishment integration and tests pass.

## Required final response

Include:

- files changed
- pipeline services reused/extended
- tests added
- verification commands/results
- any mocked external provider behavior
