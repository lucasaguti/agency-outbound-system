# Web Console Rollout Gates (Step 24)

## Purpose
This document defines deterministic release gates for promoting the unified control-plane UI and API workflow surfaces.

A rollout is **blocked** unless every required blocking gate passes.

## Required gate execution order
1. `pnpm --filter @repo/web-console build`
2. `pnpm --filter @repo/web-console typecheck`
3. `pnpm step24:role-access-regression`
4. `pnpm step24:operator-loop-regression`
5. `pnpm step24:admin-regression`
6. `pnpm step24:client-regression`
7. `pnpm step24:queue-scheduler-regression`
8. `pnpm step24:rollout-gate`

## Blocking gate policy
All listed gates are blocking for rollout.

Particularly for queue/scheduler confidence, rollout requires **both** of these to pass:
- Weekly report generation flow
- Sequence-enrollment worker processing flow

If either fails, rollout is blocked.

## Script responsibilities
- `step24:role-access-regression`
  - Validates auth/session and role access matrix behavior
  - Covers unauthorized handling and invalid-token recovery behavior
  - In split-origin hosting, do not require frontend middleware-only cookie redirect semantics as the primary auth gate; backend protected-route outcomes are authoritative

- `step24:operator-loop-regression`
  - Validates queue → thread detail → takeover → manual reply → handoff update → suppression loop
  - Requires event timeline evidence for thread/handoff/message entities

- `step24:admin-regression`
  - Validates offer + readiness review + campaign + launch-check + visibility controls
  - Requires campaign/offer timeline evidence

- `step24:client-regression`
  - Validates campaign overview, reports list/detail/export, handoff visibility, tenant isolation
  - Accepts export pending state as explicit degraded-state signal

- `step24:queue-scheduler-regression`
  - Executes both queue/scheduler-dependent flows and fails if either fails

- `step24:rollout-gate`
  - Orchestrates all Step 24 blocking gates
  - Emits aggregate pass/fail summary with clear non-zero exit behavior

## Pass/fail criteria
### Pass
- All scripts exit `0`
- Rollout gate summary reports no blocking failures
- Build and typecheck pass

### Fail
- Any script exits non-zero
- Queue/scheduler combined gate fails either sub-path
- Rollout gate summary reports one or more blocking failures

## Known non-blocking limitations
- If API/worker/scheduler services are unreachable in local runtime, script failures are expected environment blockers rather than code correctness failures.
- Such environment blockers are still rollout-blocking until runtime dependencies are restored.

## Local troubleshooting checklist
1. Confirm API is running and reachable at `API_BASE`
2. Confirm web console reachable at `WEB_BASE` for role-route checks
3. Confirm Redis/worker/scheduler are running for queue-dependent gates
4. Re-run individual failing gate script, then re-run `step24:rollout-gate`

