# Composition Pre-Handoff Gating Rollout and Backward Compatibility (Step 88)

## Scope

This rollout guide defines how to operate pre-execution prompt gating safely after service wiring (Steps 84 to 87), while preserving existing composition retry/override and historical readability guarantees.

## Rollout phases

### Phase 1 — Data model + hidden APIs

- Ship pre-execution data model fields and service/controller lifecycle transitions.
- Keep user-facing gating behavior effectively hidden or low-friction while validating internal event evidence.
- Ensure timeline evidence entries are written and queryable without requiring broad operator workflow changes.

Entry checks:

- `preExecutionStatus`, `approvalRequired`, `riskTriggerFlags`, and `promptSnapshotHash` persist on runs.
- Prompt-hash-bound approval semantics are enforced server-side.
- Legacy/historic rows load without requiring approval metadata backfill.

### Phase 2 — Admin-only preview and approval

- Enable pre-execution checkpoint UI in admin composition run detail.
- Keep operator write actions disabled (preview/read-only only).
- Require explicit reason-coded approval/rejection for risk-triggered runs.
- Preserve non-risk-triggered runs as non-blocking by default.

Entry checks:

- Admin can preview, approve, reject, and trace evidence links.
- Operator can inspect status/risk flags and timeline evidence, but cannot mutate run state.
- Workbench/run-detail screens render degraded/empty states safely.

### Phase 3 — Production enforcement

- Enforce provider-handoff blocking for approval-required runs until approved.
- Continue requiring reason-coded approve/reject actions.
- Validate evidence parity between run detail status and timeline events.

Entry checks:

- `approval_required_before_execution` path is active where applicable.
- Rejected runs cannot execute until reset/recomposed.
- Prompt hash drift invalidates stale approvals.

## Backward compatibility rules

- Historic runs remain readable and are treated as executed where lifecycle metadata is absent.
- Missing approval metadata in legacy rows is acceptable and must not break UI rendering.
- Existing retry/override workflows remain intact and operational.
- Run detail/workbench views must tolerate null/empty pre-execution fields.

## Signoff checklist (production enablement)

- [ ] Verifier command passes: `pnpm step88:pre-handoff-gating-rollout-and-backward-compatibility`
- [ ] Admin preview/approve/reject UI paths tested on live-like data
- [ ] Operator write-action restrictions confirmed in UI and API
- [ ] Approval-required run blocks execution until approved
- [ ] Rejection path blocks execution handoff
- [ ] Timeline evidence exists for draft/approved/rejected/execution-started transitions
- [ ] Legacy executed runs load without regressions
- [ ] Retry/override behavior remains available for existing operational flows

## Incident handling notes

### Approval backlog

Symptoms:

- Growing count of `DRAFT_PROMPT` runs with `approvalRequired=true`
- SLA breach risk for outbound campaign execution

Operator actions:

- Prioritize by campaign risk and oldest draft age.
- Use run detail pre-execution risk flags + timeline evidence to triage quickly.
- Escalate to admin approvers and incident owner if backlog crosses agreed threshold.

Containment:

- Do not globally disable gating by default.
- Consider temporary risk-policy threshold adjustments only with explicit incident signoff.

### Stale draft prompts

Symptoms:

- Draft prompts remain unexecuted past expected review window.
- Approvals invalidated due to prompt hash drift after context/prompt changes.

Operator actions:

- Re-open prompt preview and verify hash/current context.
- Re-approve with updated reason if prompt changed materially.
- Use timeline evidence links to confirm who approved what, when, and why.

Containment:

- Avoid bypassing hash-bound approval protections.
- Recompose/retry only with explicit reason-coded actions.

