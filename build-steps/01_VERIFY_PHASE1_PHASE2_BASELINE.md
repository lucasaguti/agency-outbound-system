# Phase 3 Build Step 01 — Verify Phase 1 and Phase 2 Baseline

## Code changes expected?

Usually no.

Small compatibility fixes are allowed only if a baseline verification failure prevents Phase 3 work and the fix is minimal, safe, and explicitly reported.

## Purpose

Verify that the repo is ready for Phase 3 before adding launch/readiness behavior.

## Prerequisites

Step 00 complete.

## Required checks

Inspect the repo and verify:

### Phase 1 baseline
- admin-only auth exists
- seeded admin flow remains intact
- protected APIs require auth
- health/preflight still work
- Phase 1 verification scripts/tests still pass if present

### Phase 2 baseline
- campaign substrate models exist
- campaign dashboard exists or has an active route
- catalog models/services/APIs/UI exist as expected
- campaign dispatch schedule exists
- campaign substrate completeness exists
- `/app/campaigns/new` and `/app/campaigns/:id` either exist or have a known Phase 2 placeholder/workspace route

### Active architecture
Report:
- backend/API framework and folder structure
- ORM/migration tooling
- validation library if any
- active web app routing architecture
- whether `transitional-compatibility` files are intentionally active
- where new Phase 3 work should be placed

## Verification commands

Run repo-native checks:
- typecheck
- lint if available
- tests if available
- build
- Phase 1/Phase 2 acceptance scripts if present

Use the actual repo commands after inspecting package scripts.

## Stop point

Stop after baseline verification.

Do not implement Phase 3 schema, services, APIs, or UI in this step.

## Final response requirements

Final response must include:
- baseline status: pass/fail
- commands run and results
- active architecture summary
- files changed, if any
- blockers before Step 02, if any
