# Phase 4 Build Step 00 — Load Phase 4 Context

## Code changes expected?

No.

## Purpose

Load Phase 4 as the governing context for all later implementation steps.

## Instructions for coding agent

Read this file and the reference files:
- `reference/PHASE4_SCOPE_AND_GUARDRAILS.md`
- `reference/DOMAIN_SCHEMA_CONTRACT.md`
- `reference/PIPELINE_SERVICE_CONTRACTS.md`
- `reference/API_CONTRACTS.md`
- `reference/UI_UX_CONTRACTS.md`

Treat them as authoritative Phase 4 operating rules.

## Required confirmations

Confirm that Phase 4 is additive on top of Phase 1, Phase 2, and Phase 3.

Confirm that Phase 4 implements:
- candidate source runs
- Lane A launch-time CSV normalization pipeline
- Lane B launch-time web-assisted identification pipeline
- DUAL lane launch-time orchestration
- raw candidate input capture
- candidate normalization records
- deterministic dedupe
- outbound candidate pool insertion
- pool population records
- candidate pool summaries
- pipeline inspection APIs/UI

Confirm that Phase 4 does not implement:
- weekly replenishment execution
- dispatch jobs
- live SendGrid dispatch
- reply ingestion or reply windows
- Telegram alert execution
- pause/unpause runtime behavior
- multicampaign launch execution
- `ACTIVE` transition

## Stop point

Stop after confirmation.

## Final response requirements

Final response must include:
- `Phase 4 context loaded`
- key scope constraints recognized
- confirmation that no code changes were made
