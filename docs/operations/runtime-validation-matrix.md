# Runtime Validation Matrix (Step 71 Harness Foundation)

## Purpose

Define the canonical operator runbook for live runtime validation, including shared harness contracts, evidence conventions, grouped execution, and blocking/non-blocking failure policy.

## Canon traceability and drift governance (Step 198)

- Desired-state architecture source of truth is `desired-state-canon-v1_5.md`.
- Runtime validation and ops guidance must classify behavior using explicit status labels:
  - **desired-state compliant**
  - **transitional compatibility**
  - **known drift**
- Transitional compatibility paths are temporary operating allowances and must not be interpreted as desired-state truth.
- Known drift is implementation lag against canon and must be tracked as remediation work, not normalized architecture.
- Any rollout/refactor updates in this matrix must map affected checks/policies back to canon clauses and document intentional temporary exceptions.
- Silent expansion of fallback behavior is disallowed; fallback retention requires verifier coverage and explicit exit criteria.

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

### Step 74 queue runtime liveness / scheduler-worker / internal callback trust gates

- `pnpm step74:runtime-liveness-regression`
- `pnpm step74:queue-scheduler-regression`
- `pnpm step74:worker-internal-callback-smoke`

Step 74 failures are **blocking** for stale heartbeat, backlog threshold breach, scheduler/worker trigger path failures, and any internal callback auth bypass; observational queue-movement inconclusive signals are **non-blocking warning**.

### Step 75 object storage / weekly report async / artifact persistence trust gates

- `pnpm step75:runtime-weekly-report-smoke`
- `pnpm step75:weekly-report-replay-smoke`
- `pnpm step74:runtime-weekly-report-smoke` (compatibility alias)
- `pnpm step74:weekly-report-replay-smoke` (compatibility alias)

Step 75 failures are **blocking** for object storage unreachability, async report-path incompleteness, and artifact retrieval/readability failures.

### Step 76 outbound composition / send provider / webhook feedback / campaign safety trust gates

- `pnpm step76:sendgrid-webhook-feedback-smoke`
- `pnpm step75:sendgrid-webhook-feedback-smoke` (compatibility alias)

Step 76 failures are **blocking** for composition orchestration proof gaps, provider send rejection due to app/runtime faults, webhook ingestion/status mutation failures, and campaign safety automation regressions.

### Step 77 ingestion / llm-assist review queue / operator console trust gates

- `pnpm step77:llm-assist-review-runtime-smoke`
- `pnpm step77:operator-ingestion-console-ui-smoke`
- `pnpm step76:llm-assist-review-runtime-smoke` (compatibility alias)
- `pnpm step76:operator-ingestion-console-ui-smoke` (compatibility alias)

Step 77 failures are **blocking** for assist enqueue/processing deadlocks, callback auth or processing regressions, review queue state mismatches, and operator ingestion console parity failures.

### Step 78 UI observability / degraded partial-load / reason-code contract trust gates

- `pnpm step78:web-console-observability-smoke`
- `pnpm step77:web-console-observability-smoke` (compatibility alias)

Step 78 failures are **non-blocking for backend launch** but **blocking for operations UX signoff** when status/reason parity or observability route reachability regressions are detected. Degraded-state detection is warning-only when runtime is fully healthy.

### Step 79 cross-component wiring synergy / production go-no-go trust gates

- `pnpm step79:cross-component-runtime-validation`
- `pnpm step79:go-no-go-summary -- --run-id=<runtime-run-id>`

Step 79 enforces final release policy: **no blocking failures**, complete evidence archive for all grouped runtime domains, and warning reason-code ownership/ETA metadata completeness (inline metadata preferred, fallback registry accepted).

### Step 80 runtime UI live polling cadence / visibility / failure backoff trust gates

- `pnpm step80:runtime-ui-live-polling-cadence-visibility-and-failure-backoff`

Step 80 failures are **blocking** for hidden-tab or route-exit polling leaks, unclear live-mode state, and missing failure backoff protections. Data-age metadata omissions are **non-blocking** but required for ops UX signoff.

### Step 81 runtime UI timeline polling / reason-code traceability / deep links trust gates

- `pnpm step81:runtime-ui-timeline-polling-reason-code-traceability-and-deep-links`

Step 81 failures are **blocking** when reason codes lack proof paths, timeline polling duplicates/loses events, or deep links to system-operations evidence are broken. Timeline action disablement with explicit explanation is an acceptable temporary state.

### Step 82 runtime UI backlog-age state semantics / active incidents / change highlights trust gates

- `pnpm step82:runtime-ui-backlog-age-state-semantics-active-incidents-and-change-highlights`

Step 82 failures are **blocking** when backlog stale-unavailable telemetry is presented as healthy/no-backlog, when active degraded/down incidents are not grouped near top-of-screen, or when non-healthy copy omits why-you-see-this and what-changes-next semantics. Changed-value highlighting omissions are **non-blocking** but required for ops UX signoff.

### Step 83 runtime UI auditability verification / rollout / future push updates trust gates

- `pnpm step83:runtime-ui-auditability-verification-rollout-and-future-push-updates`

Step 83 failures are **blocking** when runtime UI auditability verifier coverage is missing, operator docs misstate stale-unavailable or proof-path behavior, or Stage B push is documented as active implementation. This step confirms Stage A polling-first rollout and Stage B deferred-design handoff.

### Step 88 pre-handoff gating verification / rollout / backward compatibility trust gates

- `pnpm step88:pre-handoff-gating-rollout-and-backward-compatibility`

Step 88 failures are **blocking** when pre-execution gating evidence diverges across API/service/UI surfaces, when admin-only write-action policy regresses, or when legacy run loading is no longer compatible with missing pre-execution metadata. This step confirms rollout guidance, compatibility boundaries, and verifier-proof wiring for staged production enablement.

### Step 131 lead materialization rollout / validation / regression guards / governance trust gates

- `pnpm step131:lead-materialization-rollout-validation-regression-guards-and-governance`

Step 131 failures are **blocking** when governance docs understate sandbox-vs-live authority boundaries, when launch lifecycle authority can be interpreted as bypassed by materialization actions, when lead-materialization readiness keys or policy gating signals regress, or when sandbox evidence wiring for lead-origin/materialization traces is missing.

### Step 171 runtime validation matrix / policy documentation convergence trust gates

- `pnpm step171:runtime-validation-matrix-and-policy-documentation-convergence`

Step 171 failures are **blocking** when runtime trust gates diverge from v1.5 grouped required/optional launch-check semantics, when compatibility/deprecation guidance is missing or inconsistent across matrix/policy docs, when sandbox advisory boundaries are documented ambiguously relative to lifecycle authority, or when migration-exit criteria are omitted from operational validation guidance.

### Step 179 two-lane model routing validation / runtime matrix / governance rollout trust gates

- `pnpm step179:two-lane-model-routing-validation-runtime-matrix-and-governance-rollout`

Step 179 failures are **blocking** when lane-routing governance docs do not clearly define lane workload boundaries and primary models (`gpt-5.4` assist, `gpt-5.4-mini` composition), when lane-based control-plane/guardrail rollout phases are undocumented, or when runtime validation gates omit per-lane effective-model observability, budget/guardrail checks, and fallback/regression monitoring expectations.

### Step 185 candidate-first readiness rollout docs / runbooks / verification / success-gates trust gates

- `pnpm step185:candidate-first-readiness-rollout-docs-runbooks-verification-and-success-gates`

Step 185 failures are **blocking** when rollout guidance does not explicitly cover canonical-only/candidate-only/OR-mode semantics, when invariant safety checks are documented ambiguously as optional under candidate-first contracts, when downstream continuity protections (including `downstream_execution_continuity_ready`) are not represented in verification/runbook guidance, or when agency candidate-first prerequisites and lifecycle audit traceability expectations are missing from operations references.

### Step 198 canon traceability / drift governance / compatibility labeling trust gates

- `pnpm step198:canon-traceability-and-drift-governance-update`

Step 198 failures are **blocking** when operations/runtime governance docs do not explicitly anchor desired-state truth to `desired-state-canon-v1_5.md`, when compatibility behavior is not labeled as transitional, when drift is not classified as implementation lag, or when governance guidance fails to prohibit silent fallback expansion without explicit verifier-gated exit criteria.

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
| `RUNTIME74-LIVENESS-001` | runtime_liveness | Worker/scheduler heartbeats present and fresh within stale windows | `pnpm step74:runtime-liveness-regression` | `step37/step74-runtime-liveness-regression/health-public.json`, `step37/step74-runtime-liveness-regression/health-system.json`, `step37/step74-runtime-liveness-regression/runtime-heartbeats.json` | Critical | Blocking |
| `RUNTIME74-LIVENESS-002` | queues | LLM/weekly-report backlog thresholds within policy and no stuck queue warnings | `pnpm step74:runtime-liveness-regression` | `step37/step74-runtime-liveness-regression/queue-thresholds.json` | Critical | Blocking |
| `RUNTIME74-QUEUE-001` | auth | Operator auth for queue/scheduler observational checks | `pnpm step74:queue-scheduler-regression` | `step37/step74-queue-scheduler-regression/auth.json` | Critical | Blocking |
| `RUNTIME74-QUEUE-002` | scheduler_worker | Preflight trigger path succeeds to sample scheduler-worker liveness | `pnpm step74:queue-scheduler-regression` | `step37/step74-queue-scheduler-regression/queue-before.json`, `step37/step74-queue-scheduler-regression/queue-after.json` | Critical | Blocking |
| `RUNTIME74-QUEUE-003` | scheduler_worker | Queue movement/drain indicators captured observationally | `pnpm step74:queue-scheduler-regression` | `step37/step74-queue-scheduler-regression/queue-movement-observations.json` | Warning | Non-blocking |
| `RUNTIME74-CALLBACK-001` | internal_callback_auth | Outbound composition internal callback rejects missing/invalid token and accepts valid token | `pnpm step74:worker-internal-callback-smoke` | `step37/step74-worker-internal-callback-smoke/internal-callback-auth-matrix.json` | Critical | Blocking |
| `RUNTIME74-CALLBACK-002` | internal_callback_auth | Weekly report internal callback rejects missing/invalid token and accepts valid token | `pnpm step74:worker-internal-callback-smoke` | `step37/step74-worker-internal-callback-smoke/internal-callback-auth-matrix.json` | Critical | Blocking |
| `RUNTIME74-CALLBACK-003` | internal_callback_auth | LLM assist internal callback rejects missing/invalid token and accepts valid token | `pnpm step74:worker-internal-callback-smoke` | `step37/step74-worker-internal-callback-smoke/internal-callback-auth-matrix.json` | Critical | Blocking |
| `RUNTIME75-STORAGE-001` | object_storage | Object storage dependency reachable and no `object_storage_unreachable` reason code in healthy flow | `pnpm step75:runtime-weekly-report-smoke` | `step37/step75-runtime-weekly-report-smoke/object-storage-health.json` | Critical | Blocking |
| `RUNTIME75-REPORT-001` | reports_async | Weekly report async internal processing emits runtime started/completed (or duplicate_skipped) and persists report id | `pnpm step75:runtime-weekly-report-smoke` | `step37/step75-runtime-weekly-report-smoke/weekly-report-async.json`, `step37/step75-runtime-weekly-report-smoke/weekly-report-runtime-timeline.json`, `step37/step75-runtime-weekly-report-smoke/weekly-report-entity-timeline.json` | Critical | Blocking |
| `RUNTIME75-REPORT-002` | artifact_persistence | Report detail/list/export retrieval works and client read path surfaces completed report | `pnpm step75:runtime-weekly-report-smoke` | `step37/step75-runtime-weekly-report-smoke/weekly-report-artifact-retrieval.json`, `step37/step75-runtime-weekly-report-smoke/client-report-visibility.json` | Critical | Blocking |
| `RUNTIME75-REPLAY-001` | reports_replay | Replay path returns stable persisted report id with runtime event evidence across reruns | `pnpm step75:weekly-report-replay-smoke` | `step37/step75-weekly-report-replay-smoke/weekly-report-replay.json`, `step37/step75-weekly-report-replay-smoke/weekly-report-replay-runtime-events.json` | Critical | Blocking |
| `RUNTIME75-REPLAY-002` | artifact_persistence | Replay report artifacts remain retrievable while object storage health stays green | `pnpm step75:weekly-report-replay-smoke` | `step37/step75-weekly-report-replay-smoke/weekly-report-replay-artifacts.json` | Critical | Blocking |
| `RUNTIME76-AUTH-001` | auth_and_prereqs | Operator/admin auth plus composition token and webhook signing key prerequisites are present for outbound live checks | `pnpm step76:sendgrid-webhook-feedback-smoke` | `step37/step76-sendgrid-webhook-feedback-smoke/auth-and-prereqs.json` | Critical | Blocking |
| `RUNTIME76-COMPOSE-001` | composition | Provider-backed composition run/artifact evidence persists, or fallback reason is explicit and non-silent | `pnpm step76:sendgrid-webhook-feedback-smoke` | `step37/step76-sendgrid-webhook-feedback-smoke/composition-proof.json` | Critical | Blocking |
| `RUNTIME76-SEND-001` | send_execution | Manual send path reaches provider acceptance and persists provider response identifiers for downstream webhook correlation | `pnpm step76:sendgrid-webhook-feedback-smoke` | `step37/step76-sendgrid-webhook-feedback-smoke/send-execution.json` | Critical | Blocking |
| `RUNTIME76-WEBHOOK-001` | webhook_and_safety | Signed SendGrid webhook feedback mutates message status, writes delivery/complaint ledger truth, and auto-pauses campaign on threshold breach | `pnpm step76:sendgrid-webhook-feedback-smoke` | `step37/step76-sendgrid-webhook-feedback-smoke/webhook-feedback.json`, `step37/step76-sendgrid-webhook-feedback-smoke/ledger-and-safety.json` | Critical | Blocking |
| `RUNTIME77-AUTH-001` | assist_prereqs | Operator auth and internal execution callback token are present for assist runtime processing checks | `pnpm step77:llm-assist-review-runtime-smoke` | `step37/step77-llm-assist-review-runtime-smoke/auth-and-prereqs.json` | Critical | Blocking |
| `RUNTIME77-ASSIST-001` | assist_queue | Contact-candidate assist execution enqueues and returns execution identity for processing lifecycle | `pnpm step77:llm-assist-review-runtime-smoke` | `step37/step77-llm-assist-review-runtime-smoke/assist-queue-execution.json` | Critical | Blocking |
| `RUNTIME77-CALLBACK-001` | assist_callback | Execution callback rejects missing/invalid token and processes queued execution to settled state | `pnpm step77:llm-assist-review-runtime-smoke` | `step37/step77-llm-assist-review-runtime-smoke/assist-callback-processing.json` | Critical | Blocking |
| `RUNTIME77-REVIEW-001` | review_queue | Candidate llm-assist status and review-queue membership remain parity-consistent with timeline transition evidence | `pnpm step77:llm-assist-review-runtime-smoke` | `step37/step77-llm-assist-review-runtime-smoke/review-queue-parity.json` | Critical | Blocking |
| `RUNTIME77-REVIEW-002` | review_override | Review override operations (when candidate is review-required) produce deterministic auditable timeline transition evidence | `pnpm step77:llm-assist-review-runtime-smoke` | `step37/step77-llm-assist-review-runtime-smoke/review-override-audit.json` | Critical | Blocking |
| `RUNTIME77-UI-001` | operator_console_parity | Operator ingestion console backend APIs expose actionable review queue and sendable-summary truth | `pnpm step77:operator-ingestion-console-ui-smoke` | `step37/step77-operator-ingestion-console-ui-smoke/operator-console-parity.json` | Critical | Blocking |
| `RUNTIME77-UI-002` | operator_console_routes | Operator ingestion console routes are reachable with HTML payload/auth-boundary rendering behavior | `pnpm step77:operator-ingestion-console-ui-smoke` | `step37/step77-operator-ingestion-console-ui-smoke/operator-console-routes.json` | Critical | Blocking |
| `RUNTIME78-AUTH-001` | observability_prereqs | Operator auth succeeds and observability endpoints are callable for UI parity checks | `pnpm step78:web-console-observability-smoke` | `step37/step78-web-console-observability-smoke/auth-and-prereqs.json` | Critical | Non-blocking backend / Blocking ops UX |
| `RUNTIME78-PARITY-001` | reason_code_parity | `/health` and `/system/health` status + reason-code parity holds for compact badge and expanded reason contract | `pnpm step78:web-console-observability-smoke` | `step37/step78-web-console-observability-smoke/observability-parity.json` | Critical | Non-blocking backend / Blocking ops UX |
| `RUNTIME78-DEGRADED-001` | degraded_partial_load | Degraded partial-load contract evidence captured; healthy runtime reports warning-only informational outcome | `pnpm step78:web-console-observability-smoke` | `step37/step78-web-console-observability-smoke/degraded-partial-load.json` | Warning | Non-blocking backend / Blocking ops UX (warning-only when healthy) |
| `RUNTIME78-UI-001` | observability_routes | Admin/operator observability routes are reachable with HTML payload or expected auth-boundary rendering | `pnpm step78:web-console-observability-smoke` | `step37/step78-web-console-observability-smoke/observability-routes.json` | Critical | Non-blocking backend / Blocking ops UX |
| `RUNTIME79-LOOP-001` | cross_component_loops | Cross-component grouped runtime loops execute (scheduler/worker/db, storage persistence, protected callbacks, send/webhook/safety, UI/API contract) with archived manifests | `pnpm step79:cross-component-runtime-validation` | `step79/cross-component-runtime-validation/bundle-manifest.json`, `step79/cross-component-runtime-validation/bundle-manifest.md` | Critical | Blocking |
| `RUNTIME79-GONOGO-001` | go_no_go_policy | Final go/no-go summary blocks release on any blocking failures and emits machine-readable + operator-readable signoff artifacts | `pnpm step79:go-no-go-summary` | `step79/go-no-go-summary/go-no-go-summary.json`, `step79/go-no-go-summary/go-no-go-summary.md` | Critical | Blocking |
| `RUNTIME79-GONOGO-002` | warning_metadata | Warning reason codes include owner + remediation ETA (inline metadata preferred, fallback registry accepted) | `pnpm step79:go-no-go-summary` | `step79/go-no-go-summary/go-no-go-summary.json`, `docs/operations/runtime-go-no-go-warning-owners.json` | Critical | Blocking |
| `RUNTIME80-POLLING-001` | ui_live_polling | Adaptive polling cadence resolves to 10s or 30s based on preflight/runtime state with explicit mode controls | `pnpm step80:runtime-ui-live-polling-cadence-visibility-and-failure-backoff` | `apps/web-console/src/lib/observability/polling-policy.ts`, `apps/web-console/src/components/observability/system-ops-live-toolbar.tsx` | Critical | Blocking |
| `RUNTIME80-POLLING-002` | ui_live_polling_pause | Polling pauses when tab is hidden, route is exited, or live mode is Off | `pnpm step80:runtime-ui-live-polling-cadence-visibility-and-failure-backoff` | `apps/web-console/src/hooks/useSystemOpsLivePolling.ts`, `apps/web-console/src/lib/observability/polling-policy.ts` | Critical | Blocking |
| `RUNTIME80-POLLING-003` | ui_live_polling_backoff | Repeated refresh failures apply backoff tiers (keep, 30s, 60s) and recover after success | `pnpm step80:runtime-ui-live-polling-cadence-visibility-and-failure-backoff` | `apps/web-console/src/hooks/useSystemOpsLivePolling.ts`, `apps/web-console/src/lib/observability/polling-policy.ts` | Critical | Blocking |
| `RUNTIME80-POLLING-004` | ui_data_age_visibility | Header and panel metadata render last-updated plus data-age/stale semantics with manual refresh always available | `pnpm step80:runtime-ui-live-polling-cadence-visibility-and-failure-backoff` | `apps/web-console/src/lib/observability/data-age.ts`, `apps/web-console/src/features/system-operations/system-operations-screen.tsx` | Warning | Non-blocking / Required for signoff |
| `RUNTIME81-TIMELINE-001` | timeline_polling | System-operations timeline polls incrementally with small limits, dedupe, and new-item highlighting without full-page reload | `pnpm step81:runtime-ui-timeline-polling-reason-code-traceability-and-deep-links` | `apps/web-console/src/lib/observability/timeline-polling.ts`, `apps/web-console/src/components/observability/runtime-timeline-panel.tsx` | Critical | Blocking |
| `RUNTIME81-REASON-001` | reason_traceability | Every active reason code maps to at least one proof action (timeline filter, preflight link, panel anchor, or copy action) | `pnpm step81:runtime-ui-timeline-polling-reason-code-traceability-and-deep-links` | `apps/web-console/src/lib/observability/reason-code-routing.ts`, `apps/web-console/src/components/observability/reason-code-evidence-links.tsx` | Critical | Blocking |
| `RUNTIME81-LINKS-001` | deep_links | Runtime evidence deep links and copy actions are present and RBAC-safe with disabled-state explanations for unavailable targets | `pnpm step81:runtime-ui-timeline-polling-reason-code-traceability-and-deep-links` | `apps/web-console/src/components/observability/reason-code-evidence-links.tsx`, `apps/web-console/src/features/system-operations/system-operations-screen.tsx` | Critical | Blocking |
| `RUNTIME81-TIMELINE-002` | timeline_local_degradation | Timeline polling failures degrade locally and do not collapse health/preflight panels; Stage B SSE/WebSocket is explicitly deferred | `pnpm step81:runtime-ui-timeline-polling-reason-code-traceability-and-deep-links` | `apps/web-console/src/components/observability/runtime-timeline-panel.tsx`, `apps/web-console/src/features/system-operations/system-operations-screen.tsx` | Warning | Non-blocking / Required for signoff |
| `RUNTIME82-BACKLOG-001` | backlog_age_semantics | Backlog age renders explicit `none` / `active` / `stale-unavailable` states; stale-unavailable never masquerades as healthy/no-backlog | `pnpm step82:runtime-ui-backlog-age-state-semantics-active-incidents-and-change-highlights` | `apps/web-console/src/lib/observability/runtime-state-taxonomy.ts`, `apps/web-console/src/components/observability/system-ops-summary-cards.tsx` | Critical | Blocking |
| `RUNTIME82-INCIDENTS-001` | active_incidents_grouping | Current degraded/down reasons are pinned near top with quick actions (related panel, timeline, preflight) | `pnpm step82:runtime-ui-backlog-age-state-semantics-active-incidents-and-change-highlights` | `apps/web-console/src/components/observability/active-incidents-panel.tsx`, `apps/web-console/src/features/system-operations/system-operations-screen.tsx` | Critical | Blocking |
| `RUNTIME82-HIGHLIGHTS-001` | changed_value_highlighting | Changed metrics show previous/current values, changed-at metadata, and direction cues with 30s auto-clear dwell | `pnpm step82:runtime-ui-backlog-age-state-semantics-active-incidents-and-change-highlights` | `apps/web-console/src/lib/observability/change-highlighting.ts`, `apps/web-console/src/components/observability/system-ops-summary-cards.tsx` | Warning | Non-blocking / Required for signoff |
| `RUNTIME82-COPY-001` | trust_copy_contract | Non-healthy states explain why-you-see-this, stale-unavailable/current trust posture, and what event clears condition | `pnpm step82:runtime-ui-backlog-age-state-semantics-active-incidents-and-change-highlights` | `apps/web-console/src/components/observability/health-status-badge.tsx`, `apps/web-console/src/components/observability/system-ops-summary-cards.tsx`, `apps/web-console/src/components/observability/active-incidents-panel.tsx` | Critical | Blocking |
| `RUNTIME83-VERIFY-001` | ui_auditability_verifier | Step 83 verifier confirms Step 80-82 auditability wiring: adaptive polling, live modes, pause semantics, evidence links, timeline incremental polling, backlog taxonomy, active incidents, and highlighting helpers | `pnpm step83:runtime-ui-auditability-verification-rollout-and-future-push-updates` | `scripts/verify-step-83-runtime-ui-auditability-verification-rollout-and-future-push-updates.js` | Critical | Blocking |
| `RUNTIME83-DOCS-001` | operator_docs_signoff | Operator documentation explains live mode behavior, stale-unavailable telemetry semantics, and evidence-link expectations for incident operations | `pnpm step83:runtime-ui-auditability-verification-rollout-and-future-push-updates` | `docs/operations/operator-system-operations-guide.md`, `docs/operations/runtime-ui-auditability-rollout.md` | Critical | Blocking for ops UX signoff |
| `RUNTIME83-STAGEB-001` | polling_first_boundary | Documentation explicitly states current implementation is polling-first and Stage B SSE/WebSocket push is deferred (not partially implemented) | `pnpm step83:runtime-ui-auditability-verification-rollout-and-future-push-updates` | `docs/operations/runtime-ui-auditability-rollout.md`, `apps/web-console/src/features/system-operations/system-operations-screen.tsx` | Critical | Blocking |
| `RUNTIME88-VERIFY-001` | pre_handoff_gating_verifier | Step 88 verifier confirms pre-execution state fields, policy wiring, endpoints, event evidence, UI wiring, reason capture, and admin-only write restrictions | `pnpm step88:pre-handoff-gating-rollout-and-backward-compatibility` | `scripts/verify-step-88-pre-handoff-gating-rollout-and-backward-compatibility.js` | Critical | Blocking |
| `RUNTIME88-DOCS-001` | rollout_docs_signoff | Rollout operations guide documents staged enablement, backward compatibility rules, signoff checklist, and incident notes for approval backlog and stale draft prompts | `pnpm step88:pre-handoff-gating-rollout-and-backward-compatibility` | `docs/operations/composition-pre-handoff-gating-rollout.md` | Critical | Blocking for rollout signoff |
| `RUNTIME88-COMPAT-001` | backward_compatibility | Legacy executed runs remain readable, null/missing approval metadata is tolerated, and retry/override semantics remain intact | `pnpm step88:pre-handoff-gating-rollout-and-backward-compatibility` | `services/api/src/modules/outbound-composition/composition-artifact.service.ts`, `apps/web-console/src/features/composition/composition-run-detail-screen.tsx`, `apps/web-console/src/features/composition/composition-workbench-screen.tsx` | Critical | Blocking |
| `RUNTIME88-RBAC-001` | pre_handoff_rbac | Admin-only approve/reject/execute-approved actions are enforced while operator stays preview/read-only | `pnpm step88:pre-handoff-gating-rollout-and-backward-compatibility` | `services/api/src/modules/outbound-composition/outbound-composition.controller.ts`, `services/api/src/modules/outbound-composition/outbound-composition.service.ts`, `apps/web-console/src/features/composition/composition-run-detail-screen.tsx` | Critical | Blocking |
| `RUNTIME99-SENDGRID-001` | sendgrid_provider_readiness | System health exposes SendGrid provider readiness reason codes (`sendgrid_identity_unconfigured`, `sendgrid_identity_auth_pending`, `sendgrid_identity_auth_failed`, `sendgrid_identity_sync_stale`, `sendgrid_identity_activation_blocked`, `sendgrid_identity_provider_mismatch`) and applies DNS/provider precedence for SENDGRID identities | `pnpm step99:sendgrid-observability-runtime-validation-and-operator-admin-diagnostics` | `services/api/src/modules/system-operations/system-operations.service.ts`, `apps/web-console/src/lib/observability/reason-code-routing.ts` | Critical | Blocking |
| `RUNTIME99-SENDGRID-002` | sendgrid_timeline_normalization | Timeline includes normalized provider lifecycle events (`sending_identity.provider_sendgrid_provision_requested`, `sending_identity.provider_sendgrid_provision_completed`, `sending_identity.provider_sendgrid_sync_completed`, `sending_identity.provider_sendgrid_sync_failed`, `sending_identity.activation_blocked_provider`) with diagnosable filtering routes | `pnpm step99:sendgrid-observability-runtime-validation-and-operator-admin-diagnostics` | `services/api/src/modules/sending-identities/sending-identities.service.ts`, `apps/web-console/src/lib/observability/reason-code-routing.ts` | Critical | Blocking |
| `RUNTIME99-SENDGRID-003` | sendgrid_ops_docs_and_diagnostics | Admin/operator diagnostics guidance distinguishes DNS-ready vs provider-ready, explains manual link vs provision and break-glass behavior, and surfaces provider-focused deep links from sending identity flows | `pnpm step99:sendgrid-observability-runtime-validation-and-operator-admin-diagnostics` | `docs/operations/sending-identity-dns-rollout-compatibility.md`, `docs/operations/operator-system-operations-guide.md`, `apps/web-console/src/features/admin/sending-identities/sending-identity-detail-screen.tsx`, `apps/web-console/src/features/admin/sending-identities/sending-identity-setup-wizard-screen.tsx` | Critical | Blocking |
| `RUNTIME102-SENDGRID-001` | sendgrid_reconcile_runtime_truth | Provider provision/sync reconciles internal expected DNS rows (`sending_identity.provider_dns_reconciled`), replaces stale placeholder expectations, and triggers immediate verification after reconcile (`sending_identity.provider_dns_reconcile_failed` only when verify path is non-success/failed) | `pnpm step102:sendgrid-expected-record-reconciliation-runtime-validation-and-drift-truth` | `services/api/src/modules/sending-identities/sending-identities.service.ts`, `services/api/src/modules/sending-identities/sending-identity-dns.service.ts` | Critical | Blocking |
| `RUNTIME102-SENDGRID-002` | dmarc_policy_alignment_truth | DMARC expected template is config-backed via `DEFAULT_DMARC_RUA_MAILBOX`; mismatch appears only for real policy/live divergence and carries explicit configured-policy diagnostics (`dmarc_template_mismatch_configured_policy`) | `pnpm step102:sendgrid-expected-record-reconciliation-runtime-validation-and-drift-truth` | `packages/config/src/env.ts`, `services/api/src/modules/sending-identities/sending-identity-dns.service.ts`, `services/api/src/modules/sending-identities/sending-identity-dns-verification.service.ts` | Critical | Blocking |
| `RUNTIME102-SENDGRID-003` | sendgrid_drift_reason_truth | SendGrid drift reasoning reflects real divergence (`sendgrid_provider_dns_drift_detected`) between provider-backed expected rows/internal state/live verification, not stale template defaults or placeholder DKIM artifacts | `pnpm step102:sendgrid-expected-record-reconciliation-runtime-validation-and-drift-truth` | `services/api/src/modules/sending-identities/sending-identities.service.ts`, `docs/operations/sending-identity-dns-rollout-compatibility.md` | Critical | Blocking |
| `RUNTIME105-SENDGRID-001` | sendgrid_duplicate_domain_recovery_truth | Duplicate-domain provision failures emit actionable reason `sendgrid_provider_domain_already_exists` with explicit `link-existing` remediation rather than opaque generic provider failure | `pnpm step105:sendgrid-existing-domain-link-runtime-validation-diagnostics-and-rollout` | `services/api/src/modules/sending-identities/provider-auth-providers/sendgrid-authenticated-domain.adapter.ts`, `services/api/src/modules/sending-identities/sending-identities.service.ts`, `scripts/verify-step-103-sendgrid-duplicate-domain-detection-reason-codes-and-link-existing-remediation.js` | Critical | Blocking |
| `RUNTIME105-SENDGRID-002` | sendgrid_existing_domain_auto_link_safety | Existing-domain discovery/auto-link remains conservative: exact `{domain, subdomain}` unique-match only; ambiguous/no-match paths skip auto-link and keep manual fallback explicit | `pnpm step105:sendgrid-existing-domain-link-runtime-validation-diagnostics-and-rollout` | `services/api/src/modules/sending-identities/provider-auth-providers/sendgrid-authenticated-domain.adapter.ts`, `services/api/src/modules/sending-identities/sending-identities.service.ts`, `scripts/verify-step-104-sendgrid-existing-authenticated-domain-discovery-auto-match-and-auto-link.js` | Critical | Blocking |
| `RUNTIME105-SENDGRID-003` | sendgrid_recovery_diagnostics_rollout | Diagnostics and rollout guidance clearly classify duplicate-domain no-match/ambiguous/auto-link-success outcomes, include `autoLink*` evidence semantics, and preserve manual `link-existing` path for operators/admins | `pnpm step105:sendgrid-existing-domain-link-runtime-validation-diagnostics-and-rollout` | `docs/operations/sending-identity-dns-rollout-compatibility.md`, `scripts/verify-step-105-sendgrid-existing-domain-link-runtime-validation-diagnostics-and-rollout.js` | Critical | Blocking |
| `RUNTIME109-PLAYBOOK-001` | playbook_admin_governance | Step 109 governance verifies playbook CRUD + version lifecycle + dependency visibility rollout is documented, admin-operable, and aligned with immutability-aware policy and admin-only mutation boundaries | `pnpm step109:playbook-admin-rollout-verification-runtime-governance-and-operational-guidance` | `scripts/verify-step-109-playbook-admin-rollout-verification-runtime-governance-and-operational-guidance.js`, `docs/operations/playbook-admin-governance-and-rollout.md`, `package.json` | Critical | Blocking |
| `RUNTIME117-CAMPAIGN-LAUNCH-001` | campaign_launch_workspace_governance | Step 117 rollout/governance verifies campaign launch workspace remains the primary orchestration flow with staged dependency guidance, reusable asset boundaries, branch-and-return workflow, and readiness command-center authority aligned to backend launch checks | `pnpm step117:campaign-launch-workspace-rollout-verification-and-workflow-governance` | `scripts/verify-step-117-campaign-launch-workspace-rollout-verification-and-workflow-governance.js`, `docs/operations/campaign-launch-workspace-rollout-and-governance.md`, `docs/operations/campaign-launch-checklist.md`, `package.json` | Critical | Blocking |
| `RUNTIME131-LEAD-MAT-001` | lead_materialization_governance | Step 131 governance/verifier confirms sandbox stays advisory/no-dispatch, live launch remains lifecycle-authoritative, canonical/provenance/sendability/quality/suppression gates remain explicit, and launch/sandbox materialization evidence wiring stays intact | `pnpm step131:lead-materialization-rollout-validation-regression-guards-and-governance` | `scripts/verify-step-131-lead-materialization-rollout-validation-regression-guards-and-governance.js`, `docs/operations/sandbox-rollout-validation-governance-and-launch-workspace-integration.md`, `docs/operations/runtime-validation-matrix.md`, `services/api/src/modules/campaigns/campaigns.service.ts`, `services/api/src/modules/campaign-sandbox/campaign-sandbox.service.ts`, `apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx`, `apps/web-console/src/features/admin/sandbox/sandbox-session-review-screen.tsx`, `package.json` | Critical | Blocking |
| `RUNTIME171-GROUPED-001` | grouped_readiness_canonical | Runtime validation governance states grouped required/optional launch-check taxonomy is canonical while legacy flat checks remain temporary compatibility output | `pnpm step171:runtime-validation-matrix-and-policy-documentation-convergence` | `docs/operations/runtime-validation-matrix.md`, `docs/operations/campaign-launch-workspace-rollout-and-governance.md`, `docs/operations/campaign-launch-checklist.md` | Critical | Blocking |
| `RUNTIME171-BOUNDARY-001` | lifecycle_vs_sandbox_authority | Runtime/policy docs consistently enforce sandbox as advisory/no-dispatch and lifecycle launch checks as approve/activate authority path | `pnpm step171:runtime-validation-matrix-and-policy-documentation-convergence` | `docs/operations/runtime-validation-matrix.md`, `docs/operations/sandbox-rollout-validation-governance-and-launch-workspace-integration.md`, `docs/operations/operator-system-operations-guide.md` | Critical | Blocking |
| `RUNTIME171-MIGRATION-001` | compatibility_deprecation_exit_criteria | Compatibility bridge deprecation window and migration exit criteria remain explicit and verifier-gated in rollout governance | `pnpm step171:runtime-validation-matrix-and-policy-documentation-convergence` | `docs/operations/runtime-validation-matrix.md`, `docs/operations/campaign-launch-workspace-rollout-and-governance.md`, `scripts/verify-step-171-runtime-validation-matrix-and-policy-documentation-convergence.js`, `package.json` | Critical | Blocking |
| `RUNTIME179-ROUTING-001` | two_lane_routing_governance | Two-lane governance docs explicitly define lane domains, workload boundaries, and model assignments (`gpt-5.4` assist, `gpt-5.4-mini` composition), and explain domain-routed strategy over one-model-everywhere | `pnpm step179:two-lane-model-routing-validation-runtime-matrix-and-governance-rollout` | `docs/operations/two-lane-model-routing-governance-and-rollout.md`, `docs/operations/runtime-validation-matrix.md` | Critical | Blocking |
| `RUNTIME179-GUARDRAILS-001` | lane_guardrail_rollout | Runtime/control-plane references include lane rollout phases, per-lane enable/kill-switch/budget/allowlist guardrails, and production environment lane activation gates | `pnpm step179:two-lane-model-routing-validation-runtime-matrix-and-governance-rollout` | `services/api/src/modules/llm-control-plane/llm-control-plane.service.ts`, `services/api/src/modules/llm-governance/llm-mode-policy.ts`, `packages/config/src/env.ts` | Critical | Blocking |
| `RUNTIME179-OBSERVE-001` | lane_observability_and_regression | Validation posture explicitly covers lane routing enabled/disabled state, effective-model observability, per-lane budget checks, and fallback/regression monitoring expectations for assist/composition | `pnpm step179:two-lane-model-routing-validation-runtime-matrix-and-governance-rollout` | `services/api/src/modules/system-operations/system-operations.service.ts`, `docs/operations/two-lane-model-routing-governance-and-rollout.md`, `scripts/verify-step-179-two-lane-model-routing-validation-runtime-matrix-and-governance-rollout.js` | Critical | Blocking |
