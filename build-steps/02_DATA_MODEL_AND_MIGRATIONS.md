# AgencyOS v2 Phase 6 — Weekly Replenishment

This file is part of an additive coding-agent handoff pack. Phase 6 assumes Phases 1–5 are already implemented and verified.

Core Phase 6 rule: implement weekly lane-B replenishment for ACTIVE B/DUAL campaigns only. Do not implement replies, Telegram, candidate tests, multi-campaign launch, manual top-up experimentation, or dynamic replenishment tuning.


# 02 — Data Model and Migrations

## Expected code changes

Yes. This is the first Phase 6 code-changing step.

## Purpose

Add weekly replenishment data structures and migration changes while preserving all Phase 1–5 tables and behavior.

## Implement enums

Add the following enums or equivalent constants using the repo's existing ORM conventions:

```ts
enum WeeklyReplenishmentStatus {
  QUEUED
  RUNNING
  SUCCEEDED
  FAILED
  SKIPPED
}

enum ReplenishmentSkipReason {
  NOT_APPLICABLE_LANE_A
  CAMPAIGN_NOT_ACTIVE
  CAMPAIGN_PAUSED
  NO_DISCOVERY_CONFIG
  OPENAI_NOT_CONFIGURED
  OPENAI_WEB_SEARCH_DISABLED
  TARGET_ALREADY_MET
  NO_VALID_SENDING_SUBSTRATE
}

enum ReplenishmentEligibilityStatus {
  ELIGIBLE
  INELIGIBLE
  BLOCKED
}
```

If the repo already models background-job types/statuses as enums, add or extend support for:

```ts
BackgroundJobType.WEEKLY_REPLENISHMENT
```

If the repo already has `SourceRunType`, ensure it includes:

```ts
WEEKLY_REPLENISHMENT
```

If the repo already has `CandidatePoolPopulationRecord`, extend it with a durable population type if not already present:

```ts
populationType: LAUNCH | WEEKLY_REPLENISHMENT
```

## Implement models

### CampaignReplenishmentProfile

```ts
CampaignReplenishmentProfile {
  id: string
  campaignId: string
  isEnabled: boolean
  applicableLaneSource: string       // always B for B/DUAL campaigns
  timezoneSnapshot: string
  weeklyAnchorDay: string            // MONDAY
  weeklyAnchorTime: string           // 00:05
  dailyDispatchTargetSnapshot: number
  activeDispatchDaysCountSnapshot: number
  weeklyRequiredCandidates: number
  bufferPercent: number              // 20
  targetPoolSize: number
  createdAt: datetime
  updatedAt: datetime
}
```

### WeeklyReplenishmentEvaluation

```ts
WeeklyReplenishmentEvaluation {
  id: string
  campaignId: string
  campaignReplenishmentProfileId: string
  weekStartAt: datetime
  weekEndAt: datetime
  evaluationAt: datetime
  eligibilityStatus: ReplenishmentEligibilityStatus
  skipReason?: ReplenishmentSkipReason
  readyCandidateCountSnapshot: number
  weeklyRequiredCandidatesSnapshot: number
  targetPoolSizeSnapshot: number
  deficitCount: number
  createdAt: datetime
}
```

### WeeklyReplenishmentRun

```ts
WeeklyReplenishmentRun {
  id: string
  campaignId: string
  campaignReplenishmentProfileId: string
  weeklyReplenishmentEvaluationId: string
  status: WeeklyReplenishmentStatus
  skipReason?: ReplenishmentSkipReason
  requestedCandidateCount: number
  insertedCount: number
  rejectedCount: number
  suppressedCount: number
  laneBSourceRunId?: string
  laneBNormalizationRunId?: string
  populationRecordId?: string
  startedAt?: datetime
  completedAt?: datetime
  failureReason?: string
  createdAt: datetime
}
```

### CampaignPoolSufficiencySnapshot

```ts
CampaignPoolSufficiencySnapshot {
  id: string
  campaignId: string
  readyCandidateCount: number
  weeklyRequiredCandidates: number
  targetPoolSize: number
  deficitCount: number
  sufficiencyStatus: string          // SUFFICIENT | BELOW_TARGET | DEPLETED
  computedAt: datetime
}
```

## Relationships and indexes

Add foreign keys/relations according to repo convention:

- `CampaignReplenishmentProfile.campaignId -> Campaign.id`
- `WeeklyReplenishmentEvaluation.campaignId -> Campaign.id`
- `WeeklyReplenishmentEvaluation.campaignReplenishmentProfileId -> CampaignReplenishmentProfile.id`
- `WeeklyReplenishmentRun.campaignId -> Campaign.id`
- `WeeklyReplenishmentRun.campaignReplenishmentProfileId -> CampaignReplenishmentProfile.id`
- `WeeklyReplenishmentRun.weeklyReplenishmentEvaluationId -> WeeklyReplenishmentEvaluation.id`
- `WeeklyReplenishmentRun.laneBSourceRunId -> CandidateSourceRun.id`, optional
- `WeeklyReplenishmentRun.laneBNormalizationRunId -> CandidateNormalizationRun.id`, optional
- `WeeklyReplenishmentRun.populationRecordId -> CandidatePoolPopulationRecord.id`, optional
- `CampaignPoolSufficiencySnapshot.campaignId -> Campaign.id`

Recommended indexes:

- profile by `campaignId`
- evaluations by `campaignId`, `weekStartAt`
- runs by `campaignId`, `status`, `createdAt`
- sufficiency snapshot by `campaignId`, `computedAt`
- unique evaluation per campaign/profile/week if supported

## Data defaults

Defaults:

- `CampaignReplenishmentProfile.isEnabled = true` for B/DUAL when created.
- `weeklyAnchorDay = MONDAY`
- `weeklyAnchorTime = 00:05`
- `bufferPercent = 20`
- `WeeklyReplenishmentRun.insertedCount = 0`
- `WeeklyReplenishmentRun.rejectedCount = 0`
- `WeeklyReplenishmentRun.suppressedCount = 0`

## Do not

- Do not create reply, Telegram, candidate-test, or dynamic tuning tables.
- Do not alter Phase 5 dispatch semantics.
- Do not create lane-A replenishment models beyond skip reasons/status support.
- Do not delete existing candidate pipeline records.

## Verification

Run ORM generation/migration commands and repo-native verification, such as:

```bash
pnpm prisma generate
pnpm prisma migrate dev
pnpm typecheck
pnpm build
```

Use the actual repo commands if different.

## Stop point

Stop after the migration and type/build verification pass.

## Required final response

Include:

- files changed
- migration name/path
- schema/model changes made
- verification commands and results
- blockers/deviations
