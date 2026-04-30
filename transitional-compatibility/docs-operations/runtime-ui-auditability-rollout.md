# Runtime UI Auditability Rollout (Step 83)

## Purpose

Define rollout and verification controls for runtime UI auditability introduced across Steps 80 to 82 and finalized in Step 83.

## Current implementation boundary

- **Stage A (current): polling-first**
  - Adaptive polling cadence (Off/Auto/10s/30s)
  - Route/visibility pause behavior
  - Timeline polling with incremental merge and new-item highlighting
  - Reason-code traceability actions
  - Backlog-age taxonomy + active incidents grouping
  - Changed-value highlighting with dwell clear
- **Stage B (deferred): SSE/WebSocket**
  - Not implemented in this step
  - Design handoff only

Do not partially implement Stage B in this rollout step.

## Rollout phases

### Phase 1 (enablement)

Enable and verify:

- manual refresh remains available
- automatic 30s stable polling
- 10s degraded/in-progress polling behavior
- route and visibility pause semantics
- reason-code evidence links and quick actions
- active-incidents section pinned near top
- backlog state semantics (`none`, `active`, `stale-unavailable`)

Guardrails:

- if noisy behavior appears, set live mode to Off while retaining manual refresh and evidence links
- stale-unavailable telemetry must never be presented as healthy/no-backlog

### Phase 2 (refinement)

Follow-up improvements (non-blocking for Stage A signoff):

- persist operator live-mode preferences
- panel-level polling granularity
- improved diff visualization and dismissal controls
- timeline event batching under high volume

### Phase 3 (deferred push model)

Evaluate SSE/WebSocket only when:

- polling volume cost becomes material
- lower-latency incident detection is required
- auth and connection lifecycle guarantees are production-ready

## Operator acceptance checklist

1. Operator can explain what live mode is doing in Off/Auto/10s/30s.
2. Stale-unavailable telemetry is differentiated from no backlog.
3. Degraded/down reasons have proof paths (timeline/preflight/panel/copy actions).
4. Active incidents are visible near top when degraded/down reasons exist.
5. Polling-first scope is explicitly understood; Stage B remains deferred.

## Compatibility with Steps 71 to 79

Step 83 UI auditability verification does not replace runtime trust gates from Steps 71 to 79.

- Steps 71 to 79 remain canonical for runtime service truth, RBAC, queue/scheduler liveness, storage/report persistence, composition/send/webhook safety, and go/no-go policy.
- Steps 80 to 83 verify runtime UI observability semantics and operator auditability on top of those trust gates.

## Failure classification

- Missing Step 83 verifier wiring: **blocking**
- Operator docs missing or misleading stale-unavailable semantics: **blocking for ops UX signoff**
- Stage B push presented as active implementation: **blocking documentation defect**

