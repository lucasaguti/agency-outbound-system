# Runtime Isolation Policy for Step 16 E2E

## Policy
Each Step 16 run must use:
- exactly one `API_BASE` target
- exactly one worker context for that run

## Rationale
Running multiple API/worker contexts against the same data during one E2E execution can produce non-deterministic outcomes (duplicate queue execution, race conditions, mixed event ownership).

## Required Operator Behavior
1. Export one `API_BASE` and keep it fixed for the entire run.
2. Ensure one intended worker process is active for the target environment.
3. Execute preflight before E2E:
   - `pnpm run step16:preflight`
4. Run suites in deterministic order:
   - happy path
   - risk path

## Enforcement Points
- `scripts/step16-preflight.js` validates required environment and API health.
- `tests/e2e/run-step16.js` resolves and logs a single `API_BASE` for the run.

