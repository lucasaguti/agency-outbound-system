# Phase 5 Build Step 01 — Verify Phase 1/2/3/4 Baseline

## Code changes expected?

No, except tiny non-product fixes only if the repo cannot run verification due to an obvious local issue. Any such fix must be reported clearly.

## Purpose

Before adding Phase 5 runtime dispatch behavior, verify that previous phases are present and stable.

## Required checks

Verify Phase 1:
- admin auth exists
- protected app remains admin-only
- health/preflight still work
- provider config/capability state exists or equivalent seams exist

Verify Phase 2:
- campaign substrate models exist
- catalogs exist for playbooks, offers, sequence presets, templates, geography, sending identities
- campaign dispatch schedule exists
- substrate completeness exists

Verify Phase 3:
- campaign readiness snapshots/checks exist
- lane inputs exist
- launch record exists
- campaign can become `LAUNCHED` through accepted launch semantics

Verify Phase 4:
- candidate source runs exist
- candidate normalization/raw inputs exist
- outbound candidate pool exists
- dedupe decisions exist
- pool population records exist
- campaign candidate pool summary exists
- launched campaigns can have READY candidates

Verify code health:
- install state is sane
- typecheck passes
- build passes where repo supports it
- tests pass or known test gaps are documented
- no Phase 1 acceptance regression

## Out-of-scope guardrails

Do not implement Phase 5 runtime behavior in this step.

## Stop point

Stop after baseline verification.

## Final response requirements

Final response must include:
- baseline verification summary
- commands run and results
- any blockers
- confirmation that no Phase 5 runtime code was added
