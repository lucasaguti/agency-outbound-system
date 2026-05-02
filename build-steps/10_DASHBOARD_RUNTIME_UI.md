# Phase 5 Build Step 10 — Dashboard Runtime UI

## Code changes expected?

Yes.

## Purpose

Update the admin dashboard into a campaign operations surface with runtime metrics and actions.

## Prerequisites

- Step 09 protected runtime API routes complete

## Supporting reference

Use:
- `reference/UI_UX_CONTRACTS.md`

## Required implementation

Update `/app` dashboard or repo-equivalent dashboard route to show runtime data.

### Top metrics

Show:
- total campaigns
- ready campaigns
- launched campaigns
- active campaigns
- paused campaigns
- total ready candidates
- total sent today
- total failed dispatches today

### Campaign table

Each row should show:
- campaign name
- status
- lane mode
- ready candidate count
- active enrollment count
- sent count
- failed dispatch count
- latest launch/activation state
- actions

### Actions

Add state-appropriate actions:
- open workspace
- launch if READY
- pause if ACTIVE
- unpause if PAUSED

Actions must call protected APIs and show loading/success/error states.

## UX requirements

- Do not show fake reply counts.
- Do not imply Telegram/replies are operational.
- Disable unavailable actions with clear helper text.
- Preserve Phase 1 auth guard behavior.

## Out-of-scope guardrails

Do not implement:
- workspace runtime section
- dispatch jobs detail view
- replies
- Telegram alerts
- weekly replenishment UI

## Verification

Run:
- web-console typecheck
- UI tests if available
- build

## Stop point

Stop after dashboard runtime UI is implemented and verified.

## Final response requirements

Final response must include:
- files changed
- dashboard sections/actions added
- verification commands and results
- blockers/deviations
