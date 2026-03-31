# Client System Operations Guide (Pilot)

## Purpose
Provide a step-by-step client walkthrough of how to operate with the outbound system during pilot, including what to submit, what to review, and what evidence to keep.

## Related SOPs and Checklists
- Canonical frontend runtime: `apps/web-console` (`/admin`, `/operator`, `/client` surfaces in one process)
- [Client Onboarding Checklist](./client-onboarding-checklist.md)
- [Campaign Launch Checklist](./campaign-launch-checklist.md)
- [Reply Handling SOP](./reply-handling-sop.md)
- [Handoff Logging SOP](./handoff-logging-sop.md)
- [Incident: Bounce/Complaint Spike SOP](./incident-bounce-complaint-spike-sop.md)

## Client Workflow

### Step 1 — Submit onboarding inputs
**Step intent**  
Provide complete business and audience context so setup can be done without rework.

**Client action**
1. Provide business profile, offer positioning, and ideal customer profile details.
2. Confirm primary campaign objective and success signals.
3. Share approved compliance and opt-out language constraints.

**Expected system result**
- Client profile can be completed with valid offer/ICP fields.
- Operator can proceed without manual data patching or ambiguous assumptions.

**Evidence to capture**
- Submitted onboarding packet/version.
- Date/time of final input approval.
- Named approver from client side.

---

### Step 2 — Confirm identity and domain readiness
**Step intent**  
Ensure outbound messages can be sent from approved and properly configured identities.

**Client action**
1. Provide or approve the sending identity that will be linked to the client account.
2. Complete any required DNS/domain verification tasks with your IT/domain admin.
3. Confirm readiness status with operator before launch checks begin.

**Expected system result**
- At least one sending identity is linked and marked ready.
- Domain posture supports pilot send execution.

**Evidence to capture**
- Sending identity details approved for use.
- DNS confirmation screenshot or resolver output.
- Readiness sign-off timestamp.

---

### Step 3 — Review qualification and contact scope
**Step intent**  
Align target audience and eligibility criteria before enrollment.

**Client action**
1. Validate contact source scope and expected segmentation.
2. Confirm qualification rules and exclusion logic reflect policy.
3. Review sample records with operator for correctness.

**Expected system result**
- Contacts can be imported and qualified according to agreed rules.
- Invalid, duplicate, or suppressed contacts are excluded during downstream checks.

**Evidence to capture**
- Approved qualification criteria version.
- Contact sample review notes.
- Sign-off message for target scope.

---

### Step 4 — Approve launch checkpoint results
**Step intent**  
Authorize pilot launch only after deterministic preconditions pass.

**Client action**
1. Review operator-provided launch check results.
2. Confirm evaluation window/freeze constraints match campaign expectations.
3. Approve go-live for enrollment when no blocking guardrails remain.

**Expected system result**
- Campaign remains in a launch-eligible state.
- Enrollment can proceed under policy guardrails.

**Evidence to capture**
- Launch check summary artifact.
- Client approval record (email/ticket/comment).
- Campaign ID and approval timestamp.

---

### Step 5 — Monitor early campaign behavior
**Step intent**  
Catch quality issues quickly in the first live cycle.

**Client action**
1. Review first-wave execution summary shared by operator.
2. Confirm contact quality and message relevance from observed outcomes.
3. Escalate material concerns immediately (deliverability, complaints, audience mismatch).

**Expected system result**
- Early sends align with approved scope.
- Exceptions are visible and actionable through normal operations.

**Evidence to capture**
- Early-run performance snapshot.
- Client feedback notes and escalation references.
- Any remediation request logged with timestamp.

---

### Step 6 — Validate inbound handling expectations
**Step intent**  
Ensure your team understands how replies and stop intents are handled.

**Client action**
1. Review operator handling model for stop, interest, and objection replies.
2. Confirm SLA expectations for manual follow-up categories.
3. Verify ownership for client-side responses where required.

**Expected system result**
- Reply classification and suppression handling run consistently.
- SLA-tracked items are routed to appropriate owner queues.

**Evidence to capture**
- Confirmed SLA policy/response windows.
- Example thread IDs reviewed with operator.
- Ownership matrix for manual follow-up.

---

### Step 7 — Acknowledge handoff and incident protocols
**Step intent**  
Maintain clarity when automation is paused or incidents require rapid intervention.

**Client action**
1. Confirm who on client side receives takeover and incident communications.
2. Review handoff reason categories and escalation priorities.
3. Acknowledge pause/mitigation authority model during complaint or bounce spikes.

**Expected system result**
- Human handoff events are traceable and context-rich.
- Incident communications route to the right stakeholders quickly.

**Evidence to capture**
- Approved escalation contact list.
- Acknowledged handoff/incident protocol artifact.
- Timestamped notification receipt confirmation.

---

### Step 8 — Review weekly report and confirm closeout
**Step intent**  
Close each operating cycle with shared visibility on outcomes and next actions.

**Client action**
1. Review weekly report summary generated for your client scope.
2. Validate exported CSV and key metrics against expectations.
3. Confirm action items for next cycle (keep, adjust, pause).

**Expected system result**
- Weekly report remains retrievable with exportable data.
- Next-cycle decisions are documented with clear accountability.

**Evidence to capture**
- Report ID and CSV export artifact.
- Client review notes and decision log.
- Approved next-cycle action plan.

## Completion Criteria
- Client can follow pilot operations without ambiguity about roles, checkpoints, or evidence.
- Launch, reply handling, handoff, and incident pathways are acknowledged and documented.
- Weekly closeout is completed with report artifacts and explicit next-step decisions.

## Runtime access boundary (Step 35)

Client principals do not have access to the system runtime operations endpoints (`/system/*`) or admin LLM control-plane mutation endpoints (`/admin/llm-assist/*`).

Operational preflight execution and runtime health review are performed by operator/admin roles. Clients receive status and evidence through operator/admin communications and weekly reporting artifacts.

