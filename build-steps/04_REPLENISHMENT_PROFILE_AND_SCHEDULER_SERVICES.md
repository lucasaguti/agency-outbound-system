# AgencyOS v2 Phase 6 — Weekly Replenishment

This file is part of an additive coding-agent handoff pack. Phase 6 assumes Phases 1–5 are already implemented and verified.

Core Phase 6 rule: implement weekly lane-B replenishment for ACTIVE B/DUAL campaigns only. Do not implement replies, Telegram, candidate tests, multi-campaign launch, manual top-up experimentation, or dynamic replenishment tuning.


# 04 — Replenishment Profile and Scheduler Services

## Expected code changes

Yes.

## Purpose

Implement profile creation/maintenance and a deterministic weekly scheduler contract without yet executing lane-B candidate discovery.

## Services to implement

### CampaignReplenishmentProfileService

Responsibilities:

- create profile for B campaigns
- create profile for DUAL campaigns with `applicableLaneSource = B`
- avoid profile or disable profile for A campaigns
- recompute snapshots when dispatch schedule changes, if applicable
- enforce default anchor Monday 00:05 campaign-local time
- compute and store:
  - `dailyDispatchTargetSnapshot`
  - `activeDispatchDaysCountSnapshot`
  - `weeklyRequiredCandidates`
  - `bufferPercent`
  - `targetPoolSize`

### WeeklyReplenishmentSchedulerService

Responsibilities:

- identify campaigns due for weekly evaluation
- use campaign timezone
- use weekly anchor Monday 00:05 local time
- evaluate once per ISO week
- avoid duplicate evaluations for the same campaign/profile/week
- create or queue evaluation work through the existing background job system if available

If Phase 5 has generic `BackgroundJob`, prefer extending/reusing it with:

```text
jobType/type = WEEKLY_REPLENISHMENT
```

## Deterministic scheduler contract

For each campaign:

- derive `weekStartAt` and `weekEndAt` in campaign timezone
- consider it due only once for that week
- do not run replenishment source runs directly from scheduler scanning code
- scheduler should create/queue evaluation, not perform all pipeline work inline

## Do not

- Do not run lane-B discovery in this step.
- Do not insert candidates in this step.
- Do not build UI or APIs.
- Do not reprocess CSV.

## Tests

Add tests for:

- profile enabled for B
- profile enabled for DUAL with lane B source
- A profile disabled/not created
- weekly target and pool target snapshots
- Monday 00:05 anchor
- no duplicate evaluation/job for same week

## Stop point

Stop after profile and scheduler services compile and tests pass.

## Required final response

Include:

- files changed
- services added
- scheduler behavior implemented
- verification commands/results
