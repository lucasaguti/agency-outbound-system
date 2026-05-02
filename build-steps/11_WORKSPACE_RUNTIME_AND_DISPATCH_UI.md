# Phase 5 Build Step 11 — Workspace Runtime and Dispatch UI

## Code changes expected?

Yes.

## Purpose

Add Phase 5 runtime panels and dispatch inspection to the campaign workspace.

## Prerequisites

- Step 10 dashboard runtime UI complete

## Supporting reference

Use:
- `reference/UI_UX_CONTRACTS.md`

## Required implementation

Update campaign workspace route(s) to include runtime sections.

### Runtime panels

Add panels for:
- Launch
- Activation
- Dispatch health
- Candidate pool summary
- Activity feed

### Workspace actions

Add state-aware controls:
- Launch for READY campaigns
- Pause for ACTIVE campaigns
- Unpause for PAUSED campaigns
- View dispatch jobs

### Dispatch jobs view or drawer

Show:
- candidate
- sequence step
- scheduled time
- composition state
- send state
- provider message id
- failure reason

Allow:
- filtering by status
- inspecting message artifact
- inspecting SendGrid attempt
- inspecting runtime event log

## UX requirements

- Explicitly show activation failures and next action.
- Explicitly show provider/config blockers.
- Use loading/error/retry states.
- Preserve disabled/future placeholders for replies/Telegram if present.
- Do not add reply handling.

## Out-of-scope guardrails

Do not implement:
- reply windows
- Telegram notifications
- weekly replenishment controls
- candidate approval/rejection editing unless already available from earlier phases

## Verification

Run:
- web-console typecheck
- UI tests if available
- build

## Stop point

Stop after workspace runtime UI and dispatch inspection UI are implemented and verified.

## Final response requirements

Final response must include:
- files changed
- workspace runtime sections added
- dispatch inspection behavior
- verification commands and results
- blockers/deviations
