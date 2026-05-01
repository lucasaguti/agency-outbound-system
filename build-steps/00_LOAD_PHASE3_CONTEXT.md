# Phase 3 Build Step 00 — Load Phase 3 Context

## Code changes expected?

No.

## Purpose

Load Phase 3 as the governing context for all later implementation steps.

## Instructions for coding agent

Read this file and the reference files:
- `reference/PHASE3_SCOPE_AND_GUARDRAILS.md`
- `reference/DOMAIN_SCHEMA_CONTRACT.md`
- `reference/API_CONTRACTS.md`
- `reference/UI_UX_CONTRACTS.md`

Treat them as authoritative Phase 3 operating rules.

## Required confirmations

Confirm that Phase 3 is additive on top of Phase 1 and Phase 2.

Confirm that Phase 3 implements:
- central campaign creation/edit workspace
- lane-specific launch input storage and validation
- launch readiness groups, snapshots, and detailed checks
- launch request submission
- launch record persistence and launch audit events

Confirm that Phase 3 does not implement:
- candidate normalization execution
- candidate pool population
- candidate dedupe execution
- dispatch job creation
- live SendGrid dispatch
- live reply ingestion
- Telegram alert execution
- pause/unpause runtime behavior
- multicampaign launch execution
- weekly replenishment

## Stop point

Stop after confirmation.

## Final response requirements

Final response must include:
- `Phase 3 context loaded`
- key scope constraints recognized
- confirmation that no code changes were made
