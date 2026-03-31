# Runtime Validation Matrix (Step 37)

## Purpose
Define the canonical runtime trust-gate checks used for go-live evidence generation.

## Defaults
- Default evidence environment: `local`
- Evidence output root: `artifacts/runtime-validation/<runId>/`
- Webhook/alert checks are marked **blocked** unless explicit test credentials are provided.

## Matrix

| Check ID | Area | Requirement | Execution Method | Evidence Artifact(s) | Severity | Failure Class |
|---|---|---|---|---|---|---|
| `RUNTIME-STARTUP-001` | startup | API health endpoint reachable | `pnpm step37:runtime-startup-smoke` | `startup-smoke/health.json` | Critical | Blocking |
| `RUNTIME-DEPENDENCY-001` | dependencies | DB/Redis/Object storage represented in unified health | `pnpm step37:runtime-startup-smoke` | `startup-smoke/health.json` | Critical | Blocking |
| `RUNTIME-LIVENESS-001` | runtime_liveness | Worker and scheduler liveness represented in unified health | `pnpm step37:runtime-startup-smoke` | `startup-smoke/health.json` | Critical | Blocking |
| `RUNTIME-ALERTS-001` | alerts | Alert channel readiness validated when credentials present | `pnpm step37:runtime-startup-smoke` | `startup-smoke/summary.json` | Warning | Non-blocking / Blocked |
| `RUNTIME-AUTH-001` | auth | Operator login succeeds in runtime | `pnpm step37:runtime-preflight-smoke` | `preflight-smoke/auth.json` | Critical | Blocking |
| `RUNTIME-SYSOPS-001` | system_ops | Operator can execute preflight and latest reflects run | `pnpm step37:runtime-preflight-smoke` | `preflight-smoke/preflight-run.json`, `preflight-smoke/preflight-latest.json` | Critical | Blocking |
| `RUNTIME-HEALTH-001` | system_ops | Unified health summary + preflight freshness visible | `pnpm step37:runtime-preflight-smoke` | `preflight-smoke/health.json` | Critical | Blocking |
| `RUNTIME-WEBHOOK-001` | webhooks | Webhook path validated when credentials present | `pnpm step37:runtime-preflight-smoke` | `preflight-smoke/summary.json` | Warning | Non-blocking / Blocked |
| `RUNTIME-REPORT-001` | reports | Operator auth for report trust path | `pnpm step37:runtime-weekly-report-smoke` | `weekly-report-smoke/auth.json` | Critical | Blocking |
| `RUNTIME-REPORT-002` | reports | Weekly report async pipeline completes with evidence | `pnpm step37:runtime-weekly-report-smoke` | `weekly-report-smoke/weekly-report.json`, `weekly-report-smoke/weekly-report-timeline.json` | Critical | Blocking |
| `RUNTIME-REPORT-003` | queues | Unified health exposes weekly report queue truth | `pnpm step37:runtime-weekly-report-smoke` | `weekly-report-smoke/health.json` | Critical | Blocking |
| `RUNTIME-HEALTH-TRUTH-001` | auth | Operator auth for health-truth checks | `pnpm step37:runtime-health-truth-smoke` | `health-truth-smoke/summary.json` | Critical | Blocking |
| `RUNTIME-HEALTH-TRUTH-002` | system_ops | Unified health exposes summary/reason/runtime dimensions | `pnpm step37:runtime-health-truth-smoke` | `health-truth-smoke/health.json` | Critical | Blocking |
| `RUNTIME-HEALTH-TRUTH-003` | system_ops | Preflight freshness + timeline visibility observable | `pnpm step37:runtime-health-truth-smoke` | `health-truth-smoke/preflight-freshness.json`, `health-truth-smoke/timeline.json` | Critical | Blocking |
| `RUNTIME-RBAC-001` | rbac | Admin/operator/client authentication succeeds | `pnpm step37:runtime-rbac-smoke` | `rbac-smoke/auth.json` | Critical | Blocking |
| `RUNTIME-RBAC-002` | rbac | Live role boundaries match policy (operator preflight allow, client deny, admin-only control-plane mutation) | `pnpm step37:runtime-rbac-smoke` | `rbac-smoke/rbac-matrix.json` | Critical | Blocking |

## Go-live bundle commands
- `pnpm step37:runtime-evidence-bundle`
- `pnpm release:go-live-readiness`

## Bundle acceptance rule
Go-live readiness is acceptable only when no **Critical/Blocking** check is `failed`.

