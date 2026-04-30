# Runtime Go/No-Go Checklist (Step 79)

## Purpose

Operational signoff checklist for final cross-component runtime wiring validation before production traffic enablement.

## Required commands

1. Run cross-component bundle:
   - `pnpm step79:cross-component-runtime-validation`
2. If needed, rerun summary for a specific run:
   - `pnpm step79:go-no-go-summary -- --run-id=<runtime-run-id>`

## Grouped runtime domains (must be represented)

- API -> Redis -> Scheduler -> Worker -> DB
- API -> object storage report/composition persistence
- Worker -> protected internal callback endpoints
- API -> SendGrid -> webhook feedback -> campaign safety
- UI -> API health/reason-code contract parity

## Go/No-Go policy gates

Release is **GO** only when all are true:

1. No blocking failures in the final rollup.
2. Evidence archive is complete for all grouped domains.
3. Warning reason codes include owner and remediation ETA.
   - Source preference:
     1. inline warning metadata in runtime check details
     2. fallback registry: `docs/operations/runtime-go-no-go-warning-owners.json`
4. Environment target metadata is attached (environment, apiBase, commitSha).
5. Both artifacts are generated:
   - machine-readable: `go-no-go-summary.json`
   - operator-readable: `go-no-go-summary.md`

## Containment when NO_GO

- Do not enable full live traffic.
- Preserve all artifacts under `artifacts/runtime-validation/<run-id>/...`.
- Assign owner and remediation ETA for every warning metadata gap.
- Rerun full Step 79 bundle after remediation; do not cherry-pick partial successes.

