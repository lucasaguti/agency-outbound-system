# Reference — Phase 6 Data Model Summary

## Enums

- `WeeklyReplenishmentStatus`: `QUEUED`, `RUNNING`, `SUCCEEDED`, `FAILED`, `SKIPPED`
- `ReplenishmentSkipReason`: `NOT_APPLICABLE_LANE_A`, `CAMPAIGN_NOT_ACTIVE`, `CAMPAIGN_PAUSED`, `NO_DISCOVERY_CONFIG`, `OPENAI_NOT_CONFIGURED`, `OPENAI_WEB_SEARCH_DISABLED`, `TARGET_ALREADY_MET`, `NO_VALID_SENDING_SUBSTRATE`
- `ReplenishmentEligibilityStatus`: `ELIGIBLE`, `INELIGIBLE`, `BLOCKED`

## Models

- `CampaignReplenishmentProfile`
- `WeeklyReplenishmentEvaluation`
- `WeeklyReplenishmentRun`
- `CampaignPoolSufficiencySnapshot`

## Reused or extended prior-phase models

- `BackgroundJob`: add `WEEKLY_REPLENISHMENT` if available.
- `CandidateSourceRun`: use `type = WEEKLY_REPLENISHMENT` and `laneSource = B`.
- `CandidateNormalizationRun`: reuse for lane-B normalization.
- `CandidatePoolPopulationRecord`: distinguish `LAUNCH` vs `WEEKLY_REPLENISHMENT` if needed.
- `OutboundCandidate`: count `READY` only for sufficiency.
