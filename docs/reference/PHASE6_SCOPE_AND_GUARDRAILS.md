# Reference — Phase 6 Scope and Guardrails

## In scope

- Weekly replenishment eligibility rules.
- Deterministic weekly scheduler contract.
- Per-campaign replenishment profiles.
- Weekly evaluation and run records.
- Lane-B recurring source runs.
- Replenishment deficit calculation.
- Replenishment pool insertion.
- Pause-aware behavior.
- Dashboard and workspace visibility.

## Out of scope

- Lane-A weekly replenishment.
- Recurring CSV reuse.
- Candidate test execution.
- Reply detection, reply window, Telegram notifications.
- Multi-campaign launch execution.
- Advanced dynamic replenishment tuning.
- Manual arbitrary top-up controls.
- Fuzzy-heavy dedupe redesign.

## Critical invariants

- Lane A is launch-time only.
- DUAL weekly replenishment uses lane B only.
- Only ACTIVE campaigns replenish.
- PAUSED campaigns do not run candidate source replenishment.
- OpenAI web search must be enabled for lane B.
- READY candidate count is the only sufficiency count.
- Weekly target formula and 20% buffer are deterministic.
