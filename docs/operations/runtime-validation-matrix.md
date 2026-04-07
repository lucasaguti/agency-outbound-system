# Runtime Validation Matrix (Step 71 Harness Foundation)

## Purpose

Define the canonical operator runbook for live runtime validation, including shared harness contracts, evidence conventions, grouped execution, and blocking/non-blocking failure policy.

## Target safety defaults

- Default evidence environment: `local`
- Evidence output root: `artifacts/runtime-validation/<run-id>/<step>/<test-name>/...`
- Runtime execution must fail fast on unsafe targets unless `RUNTIME_LIVE_TEST_APPROVED=true`
- Never log secrets in evidence payloads; redact credential-like keys

## Shared test contract (required for every runtime test)

Each runtime test definition must document:

1. **Objective**
2. **Preconditions**
3. **Execution**
4. **Expected results**
5. **Evidence artifacts**
6. **Failure classification** (`blocking` or `non_blocking`)
7. **Rollback/containment**

## Shared result contract (step 71)

Every runtime result entry should include:

- `status`: `pass` | `warn` | `fail`
- `classification`: `blocking` | `non_blocking`
- `component`
- `testName`
- `reasonCodes[]`
- `evidencePaths[]`
- `startedAt`
- `finishedAt`
- optional `summary`, `details`

## Evidence conventions

Each runtime test should write:

- raw request/response payload snapshots (where safe)
- normalized summary JSON
- console transcript or structured log output
- optional markdown summary
- key identifiers when applicable (queue job IDs, event IDs, report IDs, composition IDs, provider/message IDs)

## Runtime execution groups

### Platform bootstrap

- `pnpm step37:runtime-startup-smoke`

### System operations / preflight

- `pnpm step37:runtime-preflight-smoke`

### Report pipeline

- `pnpm step37:runtime-weekly-report-smoke`

### Runtime health truth

- `pnpm step37:runtime-health-truth-smoke`

### RBAC boundaries

- `pnpm step37:runtime-rbac-smoke`

### Step 72 bootstrap/health/preflight live trust gates

- `pnpm step72:runtime-startup-smoke`
- `pnpm step72:runtime-health-truth-smoke`
- `pnpm step72:runtime-preflight-smoke`
- `pnpm step72:runtime-bootstrap-health-preflight-bundle`

All Step 72 checks are classified as **blocking** for bootstrap, dependency reachability, health parity, and preflight freshness failures.

### Step 73 auth/rbac/session/route-guard live trust gates

- `pnpm step73:runtime-rbac-smoke`
- `pnpm step72:runtime-rbac-smoke` (compatibility alias)

Step 73 RBAC and protected-surface policy failures are **blocking** (cross-surface leaks, wrong-role system-ops access, or broken unauthorized redirect/session invalidation behavior).

## Step 71 harness commands

- Single runtime test:
  - `pnpm runtime:validation:single -- --target=step37:runtime-startup-smoke`
- Group runtime tests:
  - `pnpm runtime:validation:group -- --target=platform_bootstrap`
- Full runtime bundle:
  - `pnpm runtime:validation:bundle`

## Existing Step 37 bundle commands (kept unchanged)

- `pnpm step37:runtime-evidence-bundle`
- `pnpm release:go-live-readiness`

## Exit-code policy

- Any **blocking** failure must produce non-zero exit for grouped/full commands
- Non-blocking failures must still archive evidence and appear in summaries
- Warn-only runs can exit zero

## Matrix (current checks)

| Check ID | Area | Requirement | Execution Method | Evidence Artifact(s) | Severity | Failure Class |
|---|---|---|---|---|---|---|
| `RUNTIME-STARTUP-001` | startup | API health endpoint reachable | `pnpm step37:runtime-startup-smoke` | `step37/startup-smoke/health.json` | Critical | Blocking |
| `RUNTIME-DEPENDENCY-001` | dependencies | DB/Redis/Object storage represented in unified health | `pnpm step37:runtime-startup-smoke` | `step37/startup-smoke/health.json` | Critical | Blocking |
| `RUNTIME-LIVENESS-001` | runtime_liveness | Worker and scheduler liveness represented in unified health | `pnpm step37:runtime-startup-smoke` | `step37/startup-smoke/health.json` | Critical | Blocking |
| `RUNTIME-ALERTS-001` | alerts | Alert channel readiness validated when credentials present | `pnpm step37:runtime-startup-smoke` | `step37/startup-smoke/summary.json` | Warning | Non-blocking / Blocked |
| `RUNTIME-AUTH-001` | auth | Operator login succeeds in runtime | `pnpm step37:runtime-preflight-smoke` | `step37/preflight-smoke/auth.json` | Critical | Blocking |
| `RUNTIME-SYSOPS-001` | system_ops | Operator can execute preflight and latest reflects run | `pnpm step37:runtime-preflight-smoke` | `step37/preflight-smoke/preflight-run.json`, `step37/preflight-smoke/preflight-latest.json` | Critical | Blocking |
| `RUNTIME-HEALTH-001` | system_ops | Unified health summary + preflight freshness visible | `pnpm step37:runtime-preflight-smoke` | `step37/preflight-smoke/health.json` | Critical | Blocking |
| `RUNTIME-WEBHOOK-001` | webhooks | Webhook path validated when credentials present | `pnpm step37:runtime-preflight-smoke` | `step37/preflight-smoke/summary.json` | Warning | Non-blocking / Blocked |
| `RUNTIME-REPORT-001` | reports | Operator auth for report trust path | `pnpm step37:runtime-weekly-report-smoke` | `step37/weekly-report-smoke/auth.json` | Critical | Blocking |
| `RUNTIME-REPORT-002` | reports | Weekly report async pipeline completes with evidence | `pnpm step37:runtime-weekly-report-smoke` | `step37/weekly-report-smoke/weekly-report.json`, `step37/weekly-report-smoke/weekly-report-timeline.json` | Critical | Blocking |
| `RUNTIME-REPORT-003` | queues | Unified health exposes weekly report queue truth | `pnpm step37:runtime-weekly-report-smoke` | `step37/weekly-report-smoke/health.json` | Critical | Blocking |
| `RUNTIME-HEALTH-TRUTH-001` | auth | Operator auth for health-truth checks | `pnpm step37:runtime-health-truth-smoke` | `step37/health-truth-smoke/summary.json` | Critical | Blocking |
| `RUNTIME-HEALTH-TRUTH-002` | system_ops | Unified health exposes summary/reason/runtime dimensions | `pnpm step37:runtime-health-truth-smoke` | `step37/health-truth-smoke/health.json` | Critical | Blocking |
| `RUNTIME-HEALTH-TRUTH-003` | system_ops | Preflight freshness + timeline visibility observable | `pnpm step37:runtime-health-truth-smoke` | `step37/health-truth-smoke/preflight-freshness.json`, `step37/health-truth-smoke/timeline.json` | Critical | Blocking |
| `RUNTIME-RBAC-001` | rbac | Admin/operator/client authentication succeeds | `pnpm step37:runtime-rbac-smoke` | `step37/rbac-smoke/auth.json` | Critical | Blocking |
| `RUNTIME-RBAC-002` | rbac | Role boundaries match policy (operator preflight allow, client deny, admin-only control-plane mutation) | `pnpm step37:runtime-rbac-smoke` | `step37/rbac-smoke/rbac-matrix.json` | Critical | Blocking |
| `RUNTIME72-BOOTSTRAP-001` | startup | Public and system health endpoints reachable after runtime boot | `pnpm step72:runtime-startup-smoke` | `step37/step72-startup-smoke/health-public.json`, `step37/step72-startup-smoke/health-system.json` | Critical | Blocking |
| `RUNTIME72-BOOTSTRAP-002` | dependencies | DB/Redis/object storage reachability and degraded reason surfacing parity | `pnpm step72:runtime-startup-smoke` | `step37/step72-startup-smoke/bootstrap-summary.json` | Critical | Blocking |
| `RUNTIME72-BOOTSTRAP-003` | runtime_liveness | Worker/scheduler liveness parity between public and system health | `pnpm step72:runtime-startup-smoke` | `step37/step72-startup-smoke/health-public.json`, `step37/step72-startup-smoke/health-system.json` | Critical | Blocking |
| `RUNTIME72-HEALTH-001` | auth | Operator auth for Step 72 health parity checks | `pnpm step72:runtime-health-truth-smoke` | `step37/step72-health-truth-smoke/auth.json` | Critical | Blocking |
| `RUNTIME72-HEALTH-002` | system_ops | `/health` and `/system/health` both reachable and structured | `pnpm step72:runtime-health-truth-smoke` | `step37/step72-health-truth-smoke/health-public.json`, `step37/step72-health-truth-smoke/health-system.json` | Critical | Blocking |
| `RUNTIME72-HEALTH-003` | system_ops | Status/summary/reason/dependency parity between health surfaces | `pnpm step72:runtime-health-truth-smoke` | `step37/step72-health-truth-smoke/health-parity.json` | Critical | Blocking |
| `RUNTIME72-PREFLIGHT-001` | auth | Operator auth for preflight execution checks | `pnpm step72:runtime-preflight-smoke` | `step37/step72-preflight-smoke/auth.json` | Critical | Blocking |
| `RUNTIME72-PREFLIGHT-002` | system_ops | Preflight run updates latest/detail with current evidence | `pnpm step72:runtime-preflight-smoke` | `step37/step72-preflight-smoke/preflight-run.json`, `step37/step72-preflight-smoke/preflight-latest.json`, `step37/step72-preflight-smoke/preflight-detail.json` | Critical | Blocking |
| `RUNTIME72-PREFLIGHT-003` | operational | Preflight freshness threshold enforced using env/default policy with actionable stale details | `pnpm step72:runtime-preflight-smoke` | `step37/step72-preflight-smoke/preflight-freshness.json`, `step37/step72-preflight-smoke/preflight-reasons.json` | Critical | Blocking |
| `RUNTIME73-AUTH-001` | auth | Admin/operator/client login and JWT/session bootstrap succeed | `pnpm step73:runtime-rbac-smoke` | `step37/step73-rbac-smoke/auth.json`, `step37/step73-rbac-smoke/claims.json` | Critical | Blocking |
| `RUNTIME73-RBAC-001` | rbac | Protected system-ops endpoints allow admin/operator and deny client/unauthorized | `pnpm step73:runtime-rbac-smoke` | `step37/step73-rbac-smoke/sysops-matrix.json`, `step37/step73-rbac-smoke/unauthorized-matrix.json` | Critical | Blocking |
| `RUNTIME73-RBAC-002` | rbac | Admin-only mutation denied to operator/client/unauthorized | `pnpm step73:runtime-rbac-smoke` | `step37/step73-rbac-smoke/admin-mutation-matrix.json` | Critical | Blocking |
| `RUNTIME73-ROUTE-001` | route_guard | Route-access and default-route behavior align with backend authorization outcomes | `pnpm step73:runtime-rbac-smoke` | `step37/step73-rbac-smoke/route-guard-parity.json` | Critical | Blocking |
| `RUNTIME73-ROUTE-002` | route_guard | Unauthorized/invalid/wrong-surface middleware redirects land on expected auth/default routes | `pnpm step73:runtime-rbac-smoke` | `step37/step73-rbac-smoke/middleware-route-checks.json` | Critical | Blocking / Blocked |

