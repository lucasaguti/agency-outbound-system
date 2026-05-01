# AgencyOS v2 Phase 3 — Scope Summary

Phase 3 is an additive build on top of completed Phase 1 and Phase 2.

Phase 1 assumed complete:
- seeded admin
- admin-only auth shell
- protected app

Phase 2 assumed complete:
- playbooks
- offers
- sequence presets
- resolved campaign sequences
- templates
- geography
- sending identities
- campaigns
- dispatch schedules
- substrate completeness foundation

Phase 3 introduces:
- central campaign creation/edit workspace as the true launch-oriented admin workflow
- lane-specific launch input storage and validation
- launch readiness groups, snapshots, and detailed checks
- launch request submission
- launch record persistence and launch audit events
- honest launch semantics: `LAUNCHED` means accepted and recorded, not actively sending

Phase 3 must not implement:
- candidate normalization execution
- candidate pool population
- dedupe execution
- dispatch job creation
- live SendGrid dispatch
- live reply ingestion
- Telegram alert execution
- pause/unpause runtime behavior
- multicampaign launch execution
- weekly replenishment

## Launch semantics

`READY` means all required Phase 3 launch readiness groups pass and a launch request may be accepted.

`LAUNCHED` means a launch request was accepted and recorded. It does **not** mean candidates exist, pool population has run, dispatch jobs were created, or sending is active.

`ACTIVE`, `PAUSED`, `COMPLETED`, and `FAILED` remain future runtime states. Do not implement their runtime behavior in Phase 3.

## Lane policy

Campaign lane mode must be one of:
- `A`
- `B`
- `DUAL`

Lane A requires CSV input metadata.

Lane B requires discovery configuration and should consider OpenAI web-search capability in readiness.

DUAL requires both CSV input metadata and discovery configuration.

## Candidate test placeholder

The workspace should reserve a candidate-test slot for B and DUAL campaigns, but the actual test execution is not implemented in Phase 3.
