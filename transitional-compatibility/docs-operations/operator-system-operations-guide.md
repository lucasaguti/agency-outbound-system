# Operator System Operations Guide (Pilot)

## Purpose
Provide a step-by-step operator walkthrough for running the system from onboarding through weekly closeout, with clear evidence expectations for auditability.

## Related SOPs and Checklists
- Canonical frontend runtime: `apps/web-console` (`/admin`, `/operator`, `/client` surfaces in one process)
- [Client Onboarding Checklist](./client-onboarding-checklist.md)
- [Campaign Launch Checklist](./campaign-launch-checklist.md)
- [Reply Handling SOP](./reply-handling-sop.md)
- [Handoff Logging SOP](./handoff-logging-sop.md)
- [Incident: Bounce/Complaint Spike SOP](./incident-bounce-complaint-spike-sop.md)

## Operator Workflow

### Step 1 — Run environment preflight
**Step intent**  
Confirm the runtime is healthy before touching client data or campaign states.

**Operator action**
1. Validate that required environment variables are loaded in the active shell (`DATABASE_URL`, `REDIS_URL`, API base URL, queue/dependency settings).
2. Verify API health endpoint responds successfully.
3. Confirm worker process is connected and processing queue events.

**Expected system result**
- API and worker are both healthy.
- No startup configuration errors or dependency connection failures are present.

**Evidence to capture**
- Timestamped health check response.
- Terminal/session reference showing API + worker processes alive.
- Any request ID associated with preflight checks.

---

### Step 2 — Verify client onboarding readiness
**Step intent**  
Ensure the client account is complete enough to safely progress into launch validation.

**Operator action**
1. Create or verify client record.
2. Create or verify client profile fields (offer, ICP, business context).
3. Confirm at least one sending identity is linked and ready.
4. Confirm qualification rules and import mappings are configured.

**Expected system result**
- Client record, client profile, and sending identity are all present and internally consistent.
- No manual database edits are required to proceed.

**Evidence to capture**
- Client ID and profile ID.
- Request IDs from create/verify operations.
- Screenshot or export showing sending identity linkage.

---

### Step 3 — Validate launch prerequisites
**Step intent**  
Prove the campaign can launch without guardrail overrides.

**Operator action**
1. Confirm contacts are imported and qualification status is complete.
2. Verify required sequence preset/template dependencies exist.
3. Execute launch checks for the target campaign.
4. Confirm freeze/evaluation windows are valid.

**Expected system result**
- Launch checks pass without policy override.
- Campaign is eligible for enrollment.

**Evidence to capture**
- Launch check output artifact.
- Campaign ID and launch validation timestamp.
- Any blocked-contacts summary (duplicates/suppressions).

**v1.5 interpretation guardrails (required for signoff)**
- Treat grouped required/optional launch-check output as canonical for launch decisions.
- Treat legacy flat checks as temporary compatibility/fallback evidence only.
- Treat policy-promoted optional checks as required blockers when present.
- Treat sandbox evidence as advisory/no-dispatch rehearsal only; approve/activate authority remains lifecycle launch checks.

**Transition-state rollout playbook (operator/admin)**
- Use required readiness cards as the first triage surface; do not begin with flat-key lists.
- Use optional readiness as secondary governance context unless a check is policy-promoted to required.
- Use legacy flat-check compatibility views only for fallback/debug workflows (for example, when validating key-by-key continuity during migration).
- When using compatibility views, map legacy keys back to grouped cards before making launch decisions.
- Treat sandbox signoff/findings as rehearsal evidence only; sandbox never substitutes for lifecycle authority in approve/activate paths.
- Apply the same readiness/lifecycle authority model to both BUSINESS and AGENCY lanes while preserving each lane's UX emphasis.

---

### Step 4 — Execute enrollment and monitor initial sends
**Step intent**  
Start outbound flow in a controlled way and verify expected delivery behavior.

**Operator action**
1. Enroll approved contacts into the validated campaign sequence.
2. Monitor early execution events for queueing/sending anomalies.
3. Confirm suppression and dedupe logic is enforcing policy.

**Expected system result**
- Eligible contacts enter sequence successfully.
- Suppressed or duplicate contacts are rejected from send execution.

**Evidence to capture**
- Enrollment job ID / request ID.
- Count of enrolled vs rejected contacts.
- Event ledger references for initial send attempts.

---

### Step 5 — Triage inbound replies and enforce SLA
**Step intent**  
Handle inbound traffic safely, with special priority for stop intents and actionable replies.

**Operator action**
1. Validate inbound message authenticity and persistence.
2. Classify intent (stop, interest, objection, other).
3. For stop intents, apply suppression immediately and verify future-send blocking.
4. For actionable non-stop replies, create/update SLA tracking and route manual work queue.

**Expected system result**
- Replies are visible in thread history.
- Stop contacts are suppressed from future sends.
- SLA items are created for manual follow-up cases.

**Evidence to capture**
- Thread IDs for processed replies.
- Suppression record IDs for stop intents.
- SLA ticket/record ID and assignment timestamp.

---

### Step 6 — Log handoffs for human takeover
**Step intent**  
Maintain full traceability whenever automation transitions to operator-owned handling.

**Operator action**
1. Perform takeover in-app when required.
2. Record structured handoff note (reason, assignee, identifiers, context).
3. Verify handoff appears in timeline and event history.
4. Update status after completion or re-automation.

**Expected system result**
- Every takeover action has at least one structured handoff entry.
- Audit trail is queryable by thread and operator.

**Evidence to capture**
- Handoff log ID.
- Operator assignee and reason category.
- Before/after status snapshot.

---

### Step 7 — Execute incident escalation when thresholds trip
**Step intent**  
Contain risk quickly if complaint/bounce signals exceed acceptable limits.

**Operator action**
1. Detect abnormal spike indicators from monitoring/reporting.
2. Trigger incident SOP for bounce/complaint spike.
3. Pause or constrain impacted sending scopes per policy.
4. Notify stakeholders with structured incident context.

**Expected system result**
- Impacted outbound operations are contained.
- Incident response path and communications are documented.

**Evidence to capture**
- Incident trigger metrics and timestamp.
- Mitigation actions applied.
- Stakeholder notification log.

---

### Step 8 — Generate weekly closeout and archive evidence
**Step intent**  
Complete the operational cycle with reportable outcomes and retained artifacts.

**Operator action**
1. Generate weekly report for the client scope.
2. Review report integrity and key deltas.
3. Export CSV and archive together with request/event references.

**Expected system result**
- Weekly report is generated and retrievable.
- CSV export is available for downstream review.

**Evidence to capture**
- Report ID and generation timestamp.
- CSV export artifact location.
- Summary of key metrics and anomalies.

## Completion Criteria
- Entire operator workflow can be executed without manual DB corrections.
- Every critical transition has captured evidence (request IDs, record IDs, timestamps).
- Cross-SOP compliance is demonstrable for onboarding, launch, replies, handoffs, and incidents.

## Runtime operations surface (Step 25)

Use the dedicated runtime panel for ongoing checks and incident triage:

- Operator route: `/operator/system`
- Admin route: `/admin/system`

### Step 35 RBAC matrix (canonical)

| Capability | Operator | Admin | Client |
| --- | --- | --- | --- |
| Read system health (`GET /system/health`) | ✅ Allowed | ✅ Allowed | ❌ Denied |
| Run system preflight (`POST /system/preflight/run`) | ✅ Allowed | ✅ Allowed | ❌ Denied |
| Read preflight latest/history/detail/freshness | ✅ Allowed | ✅ Allowed | ❌ Denied |
| Mutate LLM control-plane runtime (`/admin/llm-assist/*`) | ❌ Denied | ✅ Allowed | ❌ Denied |

Runtime execution policy: operators can execute deterministic preflight validation, but all Step 33 runtime mutation actions remain admin-only.

### What to verify in the panel
1. **Dependency health cards** show database/redis/object-storage status with observed timestamps.
2. **Runtime services table** shows API/worker/scheduler liveness and last-seen values.
3. **Preflight run panel** can trigger a deterministic preflight execution.
4. **Recent preflight history** lists completed runs with status, timestamps, request IDs, and check counts.
5. **Checklist + evidence timeline** reveal per-check outcomes and event-ledger evidence IDs.
6. **Preflight execution provenance** includes actor user/email, principal type, role, request ID, surface (`admin|operator`), warning count, and failure count.
7. **Preflight freshness** indicates whether the latest completed run is stale using `PREFLIGHT_STALE_THRESHOLD_HOURS`.

### Operator stale-preflight SOP
1. If freshness is stale, run preflight before any operational changes for the shift.
2. If preflight returns `warn`, continue only with documented risk acceptance and escalation note.
3. If preflight returns `failed`, stop runtime operations and escalate to admin/on-call.
4. Capture run ID, request ID, timestamp, and top failing checks in the incident note.

### Expected event evidence
Preflight runs should emit:

- `system.preflight.run_started`
- `system.preflight.check_completed`
- `system.preflight.run_completed`

Worker and scheduler should emit runtime heartbeats under entity type `runtime_service`.

### CLI verification
- Run `pnpm step25:system-preflight-smoke` to validate login, health, preflight execution, history, detail, and evidence assertions end-to-end.

## Live mode semantics (Step 83 auditability)

This section defines operator-facing behavior for runtime UI auditability introduced in Steps 80 through 83.

### Polling-first operating model

- Current implementation is **polling-first** (Stage A).
- Stage B push streaming (SSE/WebSocket) is **deferred** and not active in current operations.
- Operators should treat polling cadence and data-age labels as canonical runtime recency signals.

### Live mode behavior and cadence

Use the system-operations live toolbar to choose mode:

- **Off**: auto-refresh disabled; manual refresh remains available.
- **Auto**: adaptive policy-based cadence.
  - Typical steady state: 30s polling.
  - Degraded/in-progress conditions: 10s polling.
- **10s**: explicit fast cadence.
- **30s**: explicit stable cadence.

Pause semantics:

- Polling pauses when the system route is exited.
- Polling pauses when browser tab visibility is hidden.
- Failures apply backoff policy while preserving manual refresh.

### Stale-unavailable telemetry semantics

Do not treat stale-unavailable telemetry as healthy/no-backlog.

- **No backlog** means queue depth and backlog-age telemetry are trustworthy and indicate none.
- **Active backlog** means backlog exists and age is trustworthy.
- **Stale-unavailable** means telemetry trust is reduced; backlog age cannot be trusted yet.

When stale-unavailable appears:

1. Trigger manual refresh.
2. Confirm runtime health and recent timeline event flow.
3. Use evidence links and preflight context before making rollout decisions.

### Reason-code traceability and proof actions

`Reason-code traceability` actions provide operator proof paths:

- Open timeline filtered to reason context.
- Open latest preflight run.
- Open related panel anchor.
- Copy evidence bundle IDs.
- Copy reason code.

Expected behavior:

- Disabled actions must show explicit reason text.
- Warnings and degraded states should always have at least one usable proof action.

### Active incidents expectations

Degraded/down reasons appear in the top-level active incidents section.

Each row should provide:

- reason code
- affected domain/panel
- severity
- quick actions (panel, timeline, preflight)

If active incidents are missing while degraded/down reasons exist, treat as an ops UX verification regression.

## SendGrid sending-identity diagnostics (Step 99)

Use this checklist when outbound readiness is unclear for a SendGrid-backed identity:

1. Open provider timeline diagnostics (`/admin/system#runtime-timeline`) from sending-identity detail/setup links.
2. Review provider lifecycle evidence events:
   - `sending_identity.provider_sendgrid_provision_requested`
   - `sending_identity.provider_sendgrid_provision_completed`
   - `sending_identity.provider_sendgrid_sync_completed`
   - `sending_identity.provider_sendgrid_sync_failed`
   - `sending_identity.activation_blocked_provider`
3. Open system health (`/admin/system`) and inspect reason codes:
   - `sendgrid_identity_unconfigured`
   - `sendgrid_identity_auth_pending`
   - `sendgrid_identity_auth_failed`
   - `sendgrid_identity_sync_stale`
   - `sendgrid_identity_activation_blocked`
   - `sendgrid_identity_provider_mismatch`
4. Distinguish readiness layers before escalation:
   - DNS-ready (`SPF`/`DKIM`/`DMARC`) can be true while provider-ready is false.
   - Provider-ready requires SendGrid authenticated-domain status `VERIFIED` with fresh sync evidence.
5. Apply policy correctly:
   - Break-glass is activation-only.
   - Automated outbound and manual reply stay hard-blocked until provider-ready.

Manual link vs provision guidance:

- Use **Provision** when creating a new authenticated domain in SendGrid.
- Use **Manual link** when the authenticated domain already exists in SendGrid and you have its external ID.

