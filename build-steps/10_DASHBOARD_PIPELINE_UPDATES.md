# Phase 4 Build Step 10 — Dashboard Pipeline Updates

## Code changes expected?

Yes.

## Purpose

Update the campaign dashboard to show Phase 4 launch/pipeline/pool status without implying dispatch runtime is live.

## Prerequisites

- Step 09 workspace pipeline UI complete and verified

## Supporting reference

Use:
- `reference/UI_UX_CONTRACTS.md`

## Required implementation

Update the first page after login/dashboard campaign rows/cards.

Add where data exists:
- campaign name
- campaign status
- lane mode
- launch status
- latest population status
- candidate pool ready count
- candidate pool rejected count
- candidate pool suppressed count
- last population run time
- action to open workspace

### Summary cards

Add or update summary cards where appropriate:
- launched campaigns
- campaigns with candidate pools ready
- campaigns with failed/partial population
- total ready candidates across campaigns if cheap and supported

### Honesty requirement

Do not label `LAUNCHED` as actively sending.

Use copy such as:
- `Launch accepted`
- `Candidate pool ready`
- `Runtime activation pending future phase`

### Disabled future controls

Pause/unpause remains hidden or disabled.

No multicampaign launch behavior.

No live reply counts.

## Out-of-scope guardrails

Do not implement:
- live dispatch controls
- pause/unpause behavior
- reply counts
- Telegram status
- multicampaign launch
- dispatch job counts unless real from later phase

## Verification

Run:
- web-console typecheck
- build
- UI tests if available
- dashboard route smoke test if feasible

## Stop point

Stop after dashboard updates.

## Final response requirements

Final response must include:
- files changed
- dashboard fields/actions updated
- summary cards updated
- verification commands run and results
- blockers/deviations
