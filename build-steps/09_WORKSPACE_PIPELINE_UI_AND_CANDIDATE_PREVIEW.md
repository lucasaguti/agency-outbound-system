# Phase 4 Build Step 09 — Workspace Pipeline UI and Candidate Preview

## Code changes expected?

Yes.

## Purpose

Extend the Phase 3 campaign workspace with Phase 4 launch-time pipeline status, candidate pool preview, and diagnostics.

## Prerequisites

- Step 08 protected pipeline API routes complete and verified

## Supporting reference

Use:
- `reference/UI_UX_CONTRACTS.md`

## Required implementation

Extend `/app/campaigns/:id` and related workspace components using the active UI architecture.

### Add launch/population status section

Show:
- latest launch record status
- Lane A run status if applicable
- Lane B run status if applicable
- candidate pool summary
- latest pipeline timestamps
- partial/failed state if applicable

Recommended status labels:
- Launching...
- Running Lane A normalization...
- Running Lane B identification...
- Deduping candidates...
- Populating pool...
- Launch population complete
- Partial completion
- Population failed

### Add run launch population action

If campaign is `LAUNCHED` and no population record exists:
- show `Run launch population` or equivalent action
- call `POST /api/campaigns/:id/run-launch-population`
- show progress/loading/error states

If the existing Phase 3 launch flow should now trigger population immediately, wire it carefully without breaking Phase 3 launch acceptance semantics.

### Add candidate pool preview

Show:
- ready count
- rejected count
- suppressed count
- small preview table of normalized candidates

Minimum columns:
- organization
- role/title
- full name
- work email
- lane source
- confidence
- pool status

Actions:
- view details
- inspect provenance
- inspect dedupe notes

### Add pipeline diagnostics section

Expandable diagnostics:
- raw input count
- source run metadata
- normalization run metadata
- dedupe decision counts
- provenance preview

### Candidate test section

Keep placeholder/disabled unless later phase implements it.

## Honesty requirement

Do not claim the campaign is actively sending.

Use copy such as:
- `Candidate pool populated`
- `Launch accepted; runtime activation pending future phase`

## Out-of-scope guardrails

Do not implement:
- dispatch controls
- SendGrid sending
- reply window
- Telegram notifications
- approval/rejection editing flow
- pause/unpause behavior
- `ACTIVE` transition

## Verification

Run:
- web-console typecheck
- build
- UI tests if available
- route smoke tests if feasible

## Stop point

Stop after workspace pipeline UI is implemented and verified.

## Final response requirements

Final response must include:
- files changed
- workspace sections/actions added
- candidate preview behavior
- verification commands run and results
- blockers/deviations
