# Phase 4 Scope and Guardrails

## Purpose

Phase 4 converts a launched campaign into a candidate-backed campaign by executing configured outbound candidate lanes and populating the shared outbound candidate pool.

It answers:
- how Lane A runs from uploaded CSV input
- how Lane B runs from web-identification parameters
- how DUAL runs both lanes together
- how candidates normalize into one stable candidate format
- how dedupe works within runs and against the campaign pool
- how launch-time population is recorded and auditable

## In scope

- Candidate source runs for launch-time population
- Lane A CSV-based normalization path
- Lane B web-assisted identification path
- DUAL lane launch-time orchestration
- Raw candidate input capture
- Candidate normalization run records
- Outbound candidate pool model
- Deterministic dedupe fingerprints and dedupe decisions
- Pool population record
- Campaign candidate pool summary
- Pipeline status APIs
- Candidate inspection APIs
- Workspace pipeline status and candidate preview UI
- Dashboard pool summary updates

## Out of scope

Do not implement:
- weekly replenishment execution
- dispatch jobs
- live SendGrid dispatch
- reply ingestion or reply window
- Telegram alert execution
- pause/unpause runtime behavior
- multicampaign launch execution
- candidate test execution unless explicitly added in a later phase
- candidate approval/rejection editing workflow
- full crawler subsystem
- `ACTIVE` status transition

## Provider policy

- SendGrid remains later-phase email provider. Do not dispatch emails in Phase 4.
- OpenAI remains the LLM provider.
- Lane A normalization uses `gpt-5.2`.
- Lane B identification uses `gpt-5.4`.
- Lane B requires OpenAI web search capability enabled.
- Telegram remains future runtime integration, not Phase 4 execution scope.

## Lane behavior

### Lane A

Input: `CampaignCsvUpload` from Phase 3.

Operational behavior:
- parse uploaded CSV input
- create raw candidate inputs
- normalize once at launch using `gpt-5.2`
- dedupe
- populate candidate pool once

No recurring Lane A replenishment in Phase 4.

### Lane B

Input: `CampaignCandidateDiscoveryConfig` from Phase 3.

Operational behavior:
- verify OpenAI is configured and web search capability is enabled
- run web-assisted candidate identification using `gpt-5.4`
- create raw candidate inputs
- normalize to shared candidate shape
- dedupe
- populate candidate pool

No weekly replenishment execution in Phase 4.

### DUAL

Operational behavior:
- run Lane A and Lane B at launch
- normalize each lane independently
- dedupe within each lane
- dedupe across both lanes
- dedupe against existing pool
- insert into shared candidate pool

DUAL does not imply recurring CSV reprocessing.

## Campaign status semantics

`LAUNCHED` means launch accepted and candidate population may be running or complete.

`ACTIVE` remains reserved for dispatch/runtime phases.

Do not mark a campaign `ACTIVE` in Phase 4.
