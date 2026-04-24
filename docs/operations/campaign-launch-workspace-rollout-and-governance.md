# Campaign Launch Workspace Rollout and Governance (Step 117)

## Purpose

Define the campaign launch workspace as the primary orchestration surface for launch readiness while preserving reusable asset governance and backend enforcement authority.

## Why the system does not use one giant master launch form

The launch workflow spans reusable objects with different lifecycles and approval boundaries:

- strategy assets (playbooks, versions, offers),
- sequence and copy assets (sequence presets, templates),
- campaign assembly fields,
- lifecycle and readiness controls.

A single monolithic form would hide ownership boundaries, blur approval semantics, and encourage accidental coupling. The launch workspace therefore orchestrates across these domains while keeping each domain as a first-class, reusable surface.

## Launch workspace stage model

The staged flow remains:

1. Strategy
2. Sequence & Copy
3. Campaign Assembly
4. Readiness & Launch

The workspace allows operators/admins to move between stages, view dependency health, and branch to focused authoring screens with explicit return context.

## Reusable asset boundaries that remain separate

The following boundaries remain explicit and unchanged:

- Playbook and playbook-version authoring/lifecycle management.
- Offer authoring and approval lifecycle.
- Sequence preset authoring and approval lifecycle.
- Template authoring and approval lifecycle.
- Campaign lifecycle enforcement and launch checks in backend APIs.

Step 117 confirms improved orchestration UX does not collapse these reusable asset models into campaign-local-only data.

## Branch-to-authoring and return-to-workspace flow

When the workspace detects missing or misaligned dependencies:

- operators branch to adjacent authoring screens,
- author/create/approve required assets,
- return via `returnTo` and stage query context,
- resume exactly where they left off.

Session draft state preservation remains in place to reduce context loss during branch-and-return flows.

## Readiness command center and backend launch-check authority

The readiness command center is the launch-control UX surface, but backend APIs remain the authority for lifecycle transitions and launch checks.

- The command center consolidates status, blockers, next action, and latest launch-check evidence.
- Predictive UI guidance is advisory and helps prioritize action.
- Launch checks and lifecycle transitions are still validated server-side.

The operator expectation is: use workspace guidance to move faster, then rely on launch-check outcomes for final readiness truth.

## Required vs optional grouped readiness model (Steps 138-142)

Launch readiness now uses grouped taxonomy output with policy-aware promotion behavior:

- **Required groups (blocking):** `lead_readiness`, `message_readiness`, `delivery_readiness`, `launch_authority_readiness`
- **Optional groups (advisory by default):** `strategy_governance`, `copy_governance`, `playbook_governance`, `preset_governance`, `offer_governance`, `optimization_signals`

Campaign policy contracts can promote optional checks/categories into required evaluation for a given campaign context. In migrated UI surfaces:

- required groups are the primary blocker view,
- optional groups remain distinct advisory signals,
- promoted optional checks are explicitly labeled as promoted-to-required when failing.

Lifecycle approve/activate decisions are interpreted from required + promoted-required outcomes, not from optional-only failures.

## Recommended operator workflow

1. **Strategy dependencies**
   - Verify playbook, approved playbook version, and approved offer.
2. **Sequence & copy dependencies**
   - Verify approved sequence preset, alignment to selected playbook, and recommended template coverage.
3. **Campaign assembly**
   - Complete campaign assembly fields and dependency selections.
4. **Readiness & launch**
   - Use readiness command center actions: move to awaiting checks, run checks, approve, activate.
5. **Branching guidance**
   - Branch to authoring screens only when dependency gaps are explicit, then return to workspace.
6. **Predictive UI vs launch checks**
   - Use predictive indicators to prioritize remediation, but treat launch-check results as launch gate truth.

## Rollout notes

- The launch workspace is the primary launch orchestration flow.
- Campaign detail remains available for adjacent controls and deeper timeline context.
- Reusable asset governance and approval boundaries remain mandatory.
- This step verifies wiring/documentation continuity across Steps 113-116 and codifies Step 117 governance.

## Compatibility notes during migration window

- API output may temporarily include both grouped taxonomy structures and legacy flat `checks` arrays.
- Grouped required/optional sections are the primary interpretation path in campaign detail and launch workspace.
- Flat check rendering remains compatibility-only and must not be treated as primary readiness semantics.
- Operators should triage failures in this order:
  1. failing required groups,
  2. failing promoted optional checks (if policy promotes them),
  3. optional advisory gaps.

