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

