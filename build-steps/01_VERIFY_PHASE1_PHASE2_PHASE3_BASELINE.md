# Phase 4 Build Step 01 — Verify Phase 1/2/3 Baseline

## Code changes expected?

Usually no.

Small compatibility fixes are allowed only if a baseline verification failure prevents Phase 4 work and the fix is minimal, safe, and explicitly reported.

## Purpose

Verify that the repo is ready for Phase 4 before adding candidate pipeline behavior.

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
- campaign dashboard exists
- catalogs exist for playbooks/offers/sequence presets/templates/geography/sending identities
- campaign dispatch schedule exists
- substrate completeness exists

### Phase 3 baseline
- central campaign workspace exists
- lane input models exist: CSV upload metadata and discovery config
- readiness snapshots/checks exist
- launch records and launch audit events exist
- accepted launch can transition campaign to `LAUNCHED`
- Phase 3 launch does not create candidate jobs or dispatch jobs
- Phase 3 launch does not set `ACTIVE`

### Active architecture

Report:
- backend/API framework and folder structure
- ORM/migration tooling
- validation library if any
- provider adapter pattern for OpenAI if present
- storage/file pattern for CSV upload access if present
- active web app routing architecture
- whether transitional compatibility files are intentionally active
- where new Phase 4 work should be placed

## Verification commands

Run repo-native checks:
- typecheck
- lint if available
- tests if available
- build
- migration status/check if available
- Phase 1/2/3 acceptance scripts if present

Use actual repo commands after inspecting package scripts.

## Stop point

Stop after baseline verification.

Do not implement Phase 4 schema, services, APIs, or UI in this step.

## Final response requirements

Final response must include:
- baseline status: pass/fail
- commands run and results
- active architecture summary
- files changed, if any
- blockers before Step 02, if any
