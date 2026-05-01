# Phase 3 Build Step 09 — Dashboard Updates

## Code changes expected?

Yes.

## Purpose

Update the campaign dashboard to reflect Phase 3 readiness and launch state.

## Prerequisites

- Step 08 campaign workspace UI complete and verified

## Required implementation

Update the first page after login/dashboard to show Phase 3 launch-readiness context.

Each campaign row/card should show:
- campaign name
- status
- lane mode
- daily dispatch target
- dispatch days summary
- substrate completeness
- readiness summary
- latest launch status if any

Actions:
- open workspace
- launch if ready, using the same semantics as workspace launch

Pause/unpause:
- hidden or disabled
- no runtime behavior

### Dashboard cards/summary

Add or update summary cards where appropriate:
- total campaigns
- draft campaigns
- ready campaigns
- launched campaigns
- readiness blocked campaigns
- sending identity/provider warning summary if available

### Honesty requirement

Do not label `LAUNCHED` as actively sending.

If showing launched status, use copy such as:
- `Launch accepted`
- `Runtime activation pending future phase`

## Out-of-scope guardrails

Do not implement:
- live dispatch controls
- pause/unpause behavior
- reply counts
- candidate pool counts unless already real from prior/future phase
- multicampaign launch

## Verification

Run:
- web-console typecheck
- build
- UI tests if available
- smoke dashboard route if feasible

## Stop point

Stop after dashboard updates.

## Final response requirements

Final response must include:
- files changed
- dashboard fields/actions updated
- how LAUNCHED is described honestly
- verification commands run and results
- blockers/deviations
