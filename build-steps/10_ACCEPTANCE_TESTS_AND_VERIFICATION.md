# Phase 3 Build Step 10 — Acceptance Tests and Final Verification

## Code changes expected?

Yes, primarily tests and fixes required to satisfy acceptance.

## Purpose

Add or complete acceptance coverage for Phase 3 and run final verification gates.

## Prerequisites

- Step 09 dashboard updates complete and verified

## Required acceptance scenarios

### Baseline preservation
- Phase 1 auth/login/logout/session still works
- protected routes remain protected
- health/preflight still work
- Phase 2 substrate catalogs/campaign drafts still work

### Workspace scenarios
- admin can open campaign workspace
- admin can edit basics
- lane mode changes update lane input requirements
- components can be selected/updated
- readiness panel shows all five groups

### Lane readiness scenarios
- Lane A blocks when CSV upload metadata is missing
- Lane B blocks when discovery config is missing
- DUAL blocks unless both CSV metadata and discovery config are present
- candidate test section is visible only for B/DUAL and is disabled/future-labeled

### Sending identity scenarios
- missing identity blocks readiness
- inactive/disabled/invalid identity blocks readiness
- unverified identity blocks readiness
- active verified identity satisfies readiness

### Launch scenarios
- launch button disabled when readiness is blocked
- launch endpoint returns blockers when readiness fails
- valid READY campaign can create accepted launch record
- accepted launch sets campaign to `LAUNCHED`
- accepted launch writes launch audit event(s)
- launch does not create candidate jobs, dispatch jobs, or set campaign `ACTIVE`
- duplicate accepted launch is blocked unless future relaunch support exists

### Dashboard scenarios
- dashboard shows readiness summary
- dashboard shows latest launch status
- dashboard does not pretend `LAUNCHED` means actively sending
- pause/unpause remains hidden or disabled

## Final verification commands

Run repo-native commands, likely including:
- typecheck
- lint
- tests
- build
- migration status/check
- Phase 1/Phase 2 acceptance scripts if present

## Stop point

Stop after final verification.

## Final response requirements

Final response must include:
- files changed
- tests added/updated
- full verification command list and results
- acceptance checklist pass/fail
- known limitations carried into later phases
- explicit confirmation that out-of-scope runtime features were not implemented
