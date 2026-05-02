# Phase 5 Build Step 00 — Load Phase 5 Context

## Code changes expected?

No.

## Purpose

Load Phase 5 as the governing context for all later implementation steps.

## Instructions for coding agent

Read this file and the reference files:
- `reference/PHASE5_SCOPE_AND_GUARDRAILS.md`
- `reference/DOMAIN_SCHEMA_CONTRACT.md`
- `reference/VALIDATION_AND_STATE_RULES.md`
- `reference/RUNTIME_SERVICE_CONTRACTS.md`
- `reference/API_CONTRACTS.md`
- `reference/UI_UX_CONTRACTS.md`

Treat them as authoritative Phase 5 operating rules.

## Required confirmations

Confirm that Phase 5 is additive on top of Phase 1, Phase 2, Phase 3, and Phase 4.

Confirm that Phase 5 implements:
- campaign activation after accepted launch
- activation gating
- background job records
- candidate enrollment
- dispatch planning
- message composition using `gpt-5.2`
- SendGrid dispatch attempts
- provider message ID persistence
- dispatch events
- campaign runtime summary
- pause/unpause controls
- dashboard/workspace runtime visibility

Confirm that Phase 5 does not implement:
- weekly replenishment automation
- pre-launch candidate test execution
- reply ingestion
- Telegram alerts
- reply window
- multi-campaign launch execution
- provider webhook ingestion

## Stop point

Stop after confirmation.

## Final response requirements

Final response must include:
- `Phase 5 context loaded`
- key scope constraints recognized
- confirmation that no code changes were made
