# Phase 4 Build Step 11 — Acceptance Tests and Final Verification

## Code changes expected?

Yes, primarily tests and fixes required to satisfy acceptance.

## Purpose

Add or complete acceptance coverage for Phase 4 and run final verification gates.

## Prerequisites

- Step 10 dashboard updates complete and verified

## Required acceptance scenarios

### Baseline preservation

- Phase 1 auth/login/logout/session still works
- protected routes remain protected
- health/preflight still work
- Phase 2 substrate catalogs/campaign drafts still work
- Phase 3 workspace/readiness/launch records still work
- accepted launch still sets `LAUNCHED`, not `ACTIVE`

### Data model scenarios

- source runs can be created for lane A and B
- raw candidate inputs can be stored
- normalization runs can be stored
- outbound candidates can be inserted with fingerprints
- dedupe decisions can be stored
- population records can be stored
- pool summary updates correctly

### Lane A scenarios

- Lane A blocks when campaign is not `LAUNCHED`
- Lane A blocks when CSV upload metadata is missing
- Lane A creates source run and raw inputs from CSV
- Lane A records normalization model snapshot `gpt-5.2`
- Lane A does not create recurring replenishment

### Lane B scenarios

- Lane B blocks when campaign is not `LAUNCHED`
- Lane B blocks when discovery config is missing
- Lane B blocks when OpenAI is not configured
- Lane B blocks when web search is disabled
- Lane B records model snapshot `gpt-5.4`
- Lane B does not create weekly replenishment

### DUAL scenarios

- DUAL requires both CSV and discovery config
- DUAL creates one Lane A source run and one Lane B source run
- DUAL dedupes within lane, across lanes, and against pool
- DUAL creates one combined population record

### Dedupe scenarios

- duplicate work email dedupes deterministically
- duplicate organization domain + full name dedupes deterministically
- duplicate organization domain + role title fallback dedupes deterministically
- candidates without computable fingerprint are rejected/suppressed with reason
- duplicate insertion is blocked or idempotent

### API scenarios

- pipeline routes require admin auth
- run-launch-population rejects non-launched campaigns
- run-launch-population rejects missing lane inputs
- pipeline status returns source runs, normalization runs, pool summary, latest population record
- candidates endpoint paginates/filters where implemented
- raw inputs/dedupe diagnostics endpoints return expected data

### UI scenarios

- workspace shows pipeline status
- workspace shows candidate pool summary
- workspace shows candidate preview table
- workspace shows diagnostics section
- workspace does not claim active sending
- dashboard shows launch/pool status
- dashboard does not show working pause/unpause or reply behavior

### Status semantics

- no Phase 4 code sets campaign `ACTIVE`
- no dispatch jobs are created
- no SendGrid dispatch occurs
- no Telegram alerts execute

## Final verification commands

Run repo-native commands, likely including:
- typecheck
- lint
- tests
- build
- migration status/check
- Phase 1/2/3 acceptance scripts if present
- Phase 4 acceptance tests/scripts if added

Use actual repo commands after inspecting package scripts.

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
- explicit confirmation that campaigns remain `LAUNCHED`, not `ACTIVE`, after pool population
