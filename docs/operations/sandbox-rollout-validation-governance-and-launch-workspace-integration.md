# Sandbox Rollout Validation, Governance, and Launch Workspace Integration (Step 126)

## Purpose

Define sandbox as a safe rehearsal system for campaign execution behavior while preserving live campaign governance as the only source of launch authority.

## Sandbox contract: what sandbox is and is not

Sandbox is:

- a session-scoped rehearsal environment tied to a campaign snapshot,
- a no-dispatch runtime that can execute launch-adjacent checks and traces,
- an operator workflow for validating lead inputs, copy behavior, and runtime transitions before live readiness actions.

Sandbox is **not**:

- a second production launch flow,
- a replacement for campaign lifecycle transitions,
- a bypass for real launch checks required by approve/activate operations.

## Why sandbox is a session (not a campaign mode)

Sandbox is modeled as a separate session record to keep the live campaign canonical and isolate rehearsal evidence:

- Campaign remains the launchable entity and lifecycle owner.
- Sandbox sessions can be repeated for different rehearsal assumptions without mutating launch truth.
- Artifacts remain sandbox-scoped for traceability and rollback safety.

This preserves the Step 122 boundary that sandbox data is isolated from live runtime state.

## No-dispatch runtime guarantee

Sandbox runtime never performs provider dispatch. Runtime outputs are intentionally mock/simulated where necessary while preserving auditability:

- dependency/context snapshot artifacts,
- composition eligibility traces,
- mock rendered copy outputs,
- queue transition timeline artifacts,
- explicit launch-check failure summaries when launch checks do not pass.

This preserves the Step 124 contract: parity for diagnostics, no parity for sending.

## Execution clock modes and lead-source modes

Sandbox execution supports rehearsal timing and input strategy controls introduced in Step 123:

- Clock modes (immediate, accelerated, step-through) captured as explicit evidence artifacts.
- Lead source modes (real sample, manual selection, synthetic leads, mixed input) with enforced session safety limits.
- Start-run artifacts include runtime input preparation evidence, clock evidence, and live-equivalent timing evidence.

## Sandbox review and signoff policy

The sandbox review workspace (`/admin/campaigns/sandbox/[sessionId]`) provides single-page evidence review with scoped verdicts:

- `READY_FOR_LIVE_CONSIDERATION`
- `NEEDS_COPY_REVISION`
- `NEEDS_LEAD_QUALIFICATION_CHANGES`
- `NEEDS_SYSTEM_POLICY_FIX`

Sandbox verdicts are advisory inputs for iteration planning and do not alter campaign lifecycle authority.

## How to use sandbox before live launch

Recommended order:

1. Confirm campaign dependencies in launch workspace.
2. Open/create sandbox session for the target campaign and configure rehearsal inputs.
3. Start sandbox run and review generated evidence.
4. Capture signoff verdict and remediation actions.
5. Apply fixes in dependency/copy/campaign surfaces.
6. Return to launch workspace and run real launch checks.

## Launch workspace integration guidance

### Entry points

- **Campaign detail** (`/admin/campaigns/[campaignId]`): use sandbox as pre-launch rehearsal when copy/readiness uncertainty exists.
- **Campaign launch workspace** (`/admin/campaigns/[campaignId]/launch`): branch to sandbox for rehearsal, then return to launch stages.

### Feedback loop from sandbox to launch preparation

- Dependency issues -> remediate strategy/approval gaps before rerunning launch checks.
- Copy issues -> revise templates/sequence choices or review inputs.
- Lead-quality issues -> adjust lead sourcing and qualification assumptions.
- System/policy issues -> resolve governance blockers and rerun sandbox where needed.

### Live launch authority remains unchanged

- Approve/activate decisions remain gated by real campaign launch checks in campaign lifecycle APIs.
- Sandbox signoff can inform operator confidence but cannot promote lifecycle state on its own.

### Required vs optional grouped readiness interpretation

When launch-check outputs are reviewed from sandbox-adjacent workflows or linked launch surfaces:

- Treat **required groups** as blocker authority for launch lifecycle transitions.
- Treat **optional groups** as advisory governance/optimization signals unless promoted by policy.
- Treat **promoted optional checks** as required-equivalent blockers for the active policy contract.

Sandbox review language should mirror this model and avoid flat-key-only framing.

```mermaid
flowchart TD
  A[Campaign Detail or Launch Workspace] --> B[Create/Start Sandbox Session]
  B --> C[Review Sandbox Evidence and Signoff]
  C --> D{Findings}
  D -->|Dependency| E[Fix dependency assets and approvals]
  D -->|Copy| F[Revise copy/templates/sequence settings]
  D -->|Lead quality| G[Adjust lead input strategy]
  D -->|System policy| H[Resolve policy or governance blockers]
  E --> I[Return to Launch Workspace]
  F --> I
  G --> I
  H --> I
  I --> J[Run Real Launch Checks]
  J --> K{Checks pass?}
  K -->|No| I
  K -->|Yes| L[Approve and Activate via Campaign Lifecycle]
```

## Data retention and archival policy

Sandbox artifacts and session evidence use environment-driven retention TTL:

- Production default: **30 days**.
- Non-production default: **14 days**.

Implementation guidance:

- TTL must be externally configurable per environment.
- Archival/deletion jobs should target sandbox-scoped artifacts only.
- Campaign canonical lifecycle records remain under live data-retention policies.

## Rollout validation checklist

- Step 122 session model/snapshot isolation remains intact.
- Step 123 clock and lead-mode contracts remain enforced.
- Step 124 no-dispatch runtime path remains explicit.
- Step 125 review workspace route and verdict model remain constrained.
- Package/verifier wiring confirms Step 126 governance and integration documentation presence.

## Step 131 lead materialization governance boundaries

### What lead materialization is allowed to do

- Prepare execution-ready lead evidence before launch decisions.
- Use canonical contacts when available and policy-compliant.
- Expose provenance, quality, and reason-code summaries to launch and sandbox review surfaces.
- Support sandbox advisory rehearsal evidence (`sandbox.runtime.lead-materialization-summary`, `sandbox.runtime.lead-materialization-trace`).

### What lead materialization is not allowed to do

- It does not bypass campaign lifecycle actions.
- It does not grant launch authority by itself.
- It does not enable sandbox dispatch.
- It does not permit non-canonical live execution substrate.

### Sandbox vs live behavioral split

- **Sandbox:** advisory-only, no-dispatch, rehearsal-safe, can surface warning-level outcomes where policy permits.
- **Live:** policy-gated and lifecycle-controlled; approve/activate remain blocked on unmet provenance/sendability/quality/suppression/materialization keys.

### Canonical substrate and quality/provenance gates

Live launch readiness must continue to enforce:

- canonical contact substrate requirement,
- provenance completeness,
- sendability and confidence thresholds,
- suppression and duplicate checks,
- materialization completion where required.

### Why sandbox never becomes launch authority

- Sandbox signoff remains advisory.
- Launch authority remains in campaign lifecycle APIs and launch checks.
- Launch workspace messaging must continue to distinguish materialization actions from lifecycle actions.

### Required operator actions when materialization is blocked

When live materialization is blocked or incomplete:

1. Review blocking reason codes in launch workspace.
2. Resolve policy configuration (surface, limits, thresholds) or missing canonical substrate.
3. Resolve provenance/sendability/quality/suppression blockers in source data.
4. Re-run materialization/readiness checks.
5. Proceed to approve/activate only after launch checks pass.

## Dual-output compatibility during migration

During rollout windows, launch-check payloads may include both grouped and flat outputs:

- Grouped required/optional sections are the primary interpretation path.
- Flat check arrays remain compatibility-only for transitional consumers.
- Sandbox messaging must continue to emphasize no-dispatch advisory rehearsal while deferring launch authority to required/promoted-required lifecycle evaluation.

## Group 3 resolved-defaults auditability guidance (Steps 148-149)

### What to inspect in sandbox evidence

When debugging business defaulting behavior in sandbox/runtime rehearsal, inspect `sandbox.runtime.dependency-snapshot-context` first. Expected fields include:

- dependency path IDs (client profile, playbook version, offer profile, sequence preset, primary template IDs),
- resolved-default provenance (`assemblySource`, `resolvedByPolicyContract`, `resolvedAt`, `defaultAnchorClientId`),
- per-component provenance and `resolvedDefaultsSnapshot` values.

### Compatibility interpretation

- Business simplification does not remove underlying dependency models; sandbox evidence should still show the same dependency graph.
- Agency flows remain explicit-assembly oriented and should continue to present direct dependency selection.
- Resolver-derived defaults and explicit overrides can coexist (`MIXED`) and must be interpreted as an intentional policy/resolver outcome.

### Operational troubleshooting path for incorrect defaults

1. Review dependency snapshot context provenance in latest sandbox artifact.
2. Compare resolver provenance against campaign detail strategy-resolution view.
3. Confirm active policy contract and optional-governance promotion posture.
4. Re-run with advanced overrides if deterministic explicit binding is required.
5. Re-run launch checks and verify required/promoted-required state after remediation.

## Group 6 sandbox + materialization v1.5 alignment rollout and governance (Steps 162-167)

### Core v1.5 convergence stance

Group 6 is a convergence pass over existing capabilities, not a net-new subsystem:

- sandbox remains available for both BUSINESS and AGENCY campaign contexts,
- sandbox remains advisory-only and strictly no-dispatch,
- sandbox does not replace live launch checks or lifecycle authority,
- lead materialization remains inside required `lead_readiness` semantics,
- campaign-type-aware sandbox UX differences are presentational guidance only.

### Authority boundary and no-dispatch guardrails

- Sandbox session execution/state artifacts must continue to encode `NO_DISPATCH` and advisory semantics.
- Sandbox completion/signoff outcomes remain non-activating and must not imply APPROVED/ACTIVE lifecycle authority.
- Live approve/activate decisions continue to require lifecycle-gated launch-check outcomes.

### lead_readiness and materialization model alignment

- `lead_materialization_complete` remains a required check under `lead_readiness`.
- Launch workspace, campaign detail, and sandbox review should keep aligned wording for:
  - lead readiness blocked/pending/ready,
  - materialization complete/incomplete,
  - reason-code evidence summaries,
  - advisory (sandbox) vs launch-authority (lifecycle) boundaries.

### Campaign-type-aware UX compatibility

- BUSINESS and AGENCY sandbox/launch copy can differ in emphasis (minimal-input vs governance visibility).
- Those differences must not alter authority semantics:
  - both still sandbox advisory/no-dispatch,
  - both still lifecycle-gated for approve/activate.

### Group 6 rollout validation expectations

Group 6 rollout validation should verify:

1. Step 162 sandbox authority normalization remains explicit.
2. Step 163 campaign-type-aware sandbox/launch UX remains presentational-only.
3. Step 164 lead-readiness/materialization reason/evidence harmonization remains intact.
4. Step 165 sandbox review and campaign detail readiness terminology remains consistent with required/optional model.
5. Step 166 regression hardening still enforces no-dispatch, advisory-only, lifecycle boundary, and `lead_readiness` materialization grouping contracts.
6. package/verifier wiring remains complete for Steps 162-167.

