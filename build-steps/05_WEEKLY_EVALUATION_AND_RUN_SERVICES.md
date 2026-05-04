# AgencyOS v2 Phase 6 — Weekly Replenishment

This file is part of an additive coding-agent handoff pack. Phase 6 assumes Phases 1–5 are already implemented and verified.

Core Phase 6 rule: implement weekly lane-B replenishment for ACTIVE B/DUAL campaigns only. Do not implement replies, Telegram, candidate tests, multi-campaign launch, manual top-up experimentation, or dynamic replenishment tuning.


# 05 — Weekly Evaluation and Run Services

## Expected code changes

Yes.

## Purpose

Implement weekly replenishment evaluation records, run records, skipped/no-op behavior, and linkage to background jobs.

## Services to implement

### WeeklyReplenishmentEvaluationService

Responsibilities:

- create one evaluation per campaign/profile/week
- calculate ready candidate count using `OutboundCandidate.status = READY`
- calculate weekly required candidates
- calculate target pool size
- calculate deficit count
- evaluate eligibility
- store `eligibilityStatus` and `skipReason`
- create `CampaignPoolSufficiencySnapshot`

### WeeklyReplenishmentRunService

Responsibilities:

- create `WeeklyReplenishmentRun` when work is required
- create `SKIPPED` run, or no-op run, when target already met or paused based on repo conventions
- set `requestedCandidateCount = deficitCount` when deficit > 0
- link to generic background job if available
- update run status lifecycle:
  - `QUEUED`
  - `RUNNING`
  - `SUCCEEDED`
  - `FAILED`
  - `SKIPPED`

## Required behavior

### Evaluation always records audit evidence

For each weekly cycle where the scheduler evaluates a campaign, record a `WeeklyReplenishmentEvaluation`, even if no candidates are needed.

### Target already met

If deficit is zero:

- evaluation should show eligible or sufficient context
- run should be `SKIPPED` with `TARGET_ALREADY_MET`, if your implementation creates no-op runs

### Paused campaign

If paused:

- evaluation should record skip/block reason `CAMPAIGN_PAUSED`
- no lane-B source run should be created

### Lane A

Lane A should not create a candidate source replenishment run.

## Do not

- Do not execute OpenAI discovery in this step.
- Do not insert candidates in this step.
- Do not add manual top-up controls.
- Do not implement retries unless already part of background job convention.

## Tests

Add tests for:

- evaluation creation
- deficit > 0 creates queued run
- deficit = 0 creates skipped/no-op run with `TARGET_ALREADY_MET`
- paused creates skipped/no source run
- lane A does not create replenishment source run
- unique weekly evaluation behavior

## Stop point

Stop after evaluation/run services and tests pass.

## Required final response

Include:

- files changed
- evaluation/run service behavior
- tests added
- verification commands/results
