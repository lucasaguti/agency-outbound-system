# Reference — Phase 6 Service Seams

Introduce:

- `CampaignReplenishmentProfileService`
- `WeeklyReplenishmentSchedulerService`
- `WeeklyReplenishmentEvaluationService`
- `WeeklyReplenishmentRunService`
- `CampaignPoolSufficiencyService`

Reuse:

- `LaneBIdentificationService`
- `CandidateNormalizationService`
- `CandidateDedupeService`
- `CandidatePoolPopulationService`
- generic `BackgroundJob` infrastructure from Phase 5, if present

Do not merge replenishment logic directly into dispatch planning or SendGrid dispatch services.
