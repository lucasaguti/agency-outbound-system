# Campaign Launch Workspace Rollout and Governance (Step 117)

## Purpose

Define the campaign launch workspace as the primary orchestration surface for launch readiness while preserving reusable asset governance and backend enforcement authority.

## Canon traceability and drift governance (Step 198)

- Desired-state architectural source of truth is `desired-state-canon-v1_5.md`.
- Transitional behavior retained for migration or compatibility must be labeled **transitional compatibility** and never reframed as desired-state primary behavior.
- Any mismatch between implementation and canon is **known drift** (implementation lag) unless an explicitly approved newer canon supersedes v1.5.
- Refactor/rollout work must map operational changes back to canon clauses and document intentional temporary exceptions.
- Fallback scope must not expand silently; any retained fallback behavior requires explicit ownership, verification coverage, and exit criteria.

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

## Group 3 defaulting rollout and governance (Steps 144-149)

### Business auto-binding keeps the same underlying engine

- Business create/update flows can omit explicit dependency IDs.
- Resolver-based assembly still resolves the same core dependency graph: playbook version, sequence preset, offer profile, client profile, and template strategy.
- The simplification is **surface-level UX/API optionality**, not a replacement engine.

### Advanced overrides path

- Business flows can opt into advanced overrides for explicit control.
- Override values are carried through `advancedOverrides` contracts and resolved centrally.
- Governance remains policy-controlled (`business_simplified`, `business_guided`, `agency_explicit`) rather than UI-only hardcoding.

### Agency compatibility is preserved

- Agency create/detail flows continue to keep explicit assembly prominent.
- Explicit client-bound dependency selection remains available and primary for agency contexts.

### Resolved-default provenance and auditability

- Resolved defaults are persisted in campaign template-set provenance metadata (`assemblyProvenance`).
- Detail/sandbox surfaces expose whether configuration is auto-bound, overridden, or mixed.
- Sandbox runtime evidence now carries dependency path + resolved-default provenance so later reviewers can answer:
  - what defaults were chosen,
  - why they were chosen,
  - whether defaults/overrides were mixed.

### Troubleshooting when defaults seem incorrect

1. Inspect campaign detail strategy-resolution section and provenance fields.
2. Inspect sandbox dependency snapshot context and resolved-defaults provenance artifacts.
3. Verify policy contract resolution and optional-governance promotion context.
4. If needed, use business advanced overrides to force specific dependency IDs and re-run checks.
5. Re-run launch checks and confirm required/promoted-required readiness state.

## Group 4 v1.5 launch-workspace UX rollout and governance (Steps 150-155)

### Fixed required-card model

Launch readiness now uses a fixed required-card framing in launch-adjacent admin surfaces:

- **Lead Readiness**
- **Message Readiness**
- **Delivery Readiness**
- **Launch Authority Readiness**

This framing is the primary interpretation path for blockers and no longer depends on generic grouped-language ordering in UI copy.

### Per-card reason/action/evidence standard

Required cards should expose:

- one-line **Reason** for current state,
- one-line **Next action** guidance,
- expandable **Evidence** details.

When policy promotes optional checks, they must be labeled as **PROMOTED REQUIRED** in evidence contexts.

### Optional section behavior and campaign-type defaults

- **BUSINESS** campaigns: optional readiness section is collapsed by default to preserve minimal-input flow and keep primary attention on required cards.
- **AGENCY** campaigns: optional readiness section is visible by default to emphasize governance and client-context controls.
- In both cases, optional sections remain inspectable and actionable.

### Business create-to-launch alignment vs agency path

- **BUSINESS** create flow is intentionally minimal-input, focused on launch intent (audience/lead source, message intent, sending identity, schedule/send rules), with advanced dependency controls deferred behind explicit override affordances.
- **AGENCY** create/detail flow remains more explicit for client-bound assembly governance.

### Adjacent-surface consistency requirements

Campaign detail and launch-workspace home messaging should remain aligned with v1.5 semantics:

- required vs optional distinction remains explicit,
- required-card framing remains visible,
- reason/next-action wording remains consistent,
- minimal-input BUSINESS guidance and high-visibility AGENCY governance guidance remain explicit.

### Compatibility with grouped launch-check API contract

- Grouped required/optional launch-check outputs remain the canonical UI interpretation path.
- Legacy flat checks remain compatibility/fallback only.
- Launch decisions continue to use required + promoted-required semantics.

### Rollout validation expectations

Group 4 rollout validation should verify:

1. fixed required cards are present,
2. per-card reason/next-action/evidence is present,
3. campaign-type optional-visibility defaults are enforced,
4. BUSINESS minimal-input create-to-launch handoff remains aligned,
5. campaign detail and workspace home messaging remain consistent with workspace semantics,
6. package/verifier wiring remains complete for Steps 150-155.

## Group 5 agency client-layer rollout, validation, and governance (Steps 156-161)

### v1.5 product boundary and agency-only client layer

- **Primary product types:** BUSINESS and AGENCY account ownership contexts.
- **Client entities:** remain agency-managed context entities, not a third primary product track.
- **Retained client surfaces:** client portal/transparency and weekly-summary/reporting are intentionally retained for eligible agency campaign contexts.
- **Business boundary:** BUSINESS ownership contexts do not receive a client layer in v1.5.

### Business vs agency boundary examples

1. **Business account / business campaign**
   - no client-layer binding,
   - no client portal lane,
   - no agency-style client summary/reporting lane.
2. **Agency account / agency campaign**
   - client-layer paths remain available where policy allows,
   - client portal/reporting retention remains valid for managed transparency.
3. **Agency account / business campaign**
   - treated as business-lane for client-layer access,
   - agency ownership does not implicitly force client-layer enablement when campaign context is business.

### Transition notes for retained client principal/session paths

- Existing client-principal/session support is intentionally contained for retained agency-managed portal/transparency use-cases.
- This retained path is compatibility-preserving and should not be interpreted as broad product-parity expansion.
- New v1.5 feature work should avoid widening client-as-primary-product behavior without explicit product-direction approval.

### Group 5 validation expectations

Group 5 rollout validation should verify:

1. Step 156 policy boundaries continue to enforce agency-only client-layer access.
2. Step 157 weekly summary/reporting contracts remain agency-campaign guarded.
3. Step 158 client portal retention remains available for agency contexts and blocked for business contexts.
4. Step 159 admin client surfaces/filters preserve agency workflows while de-emphasizing business-lane client assumptions.
5. Step 160 no-full-client-product guardrails and transition notes remain explicit.
6. package/verifier wiring remains complete for Steps 156-161.

## Group 7 compatibility-adapter exit criteria and legacy fallback deprecation path (Steps 168-169)

### Controlled deprecation window

- Legacy flat launch-check output remains available during a controlled deprecation window.
- Grouped required/optional taxonomy remains the preferred interpretation path across launch-check consumers.
- Compatibility views are fallback-only and must not become the primary readiness UX.

### Compatibility adapter ownership and exit criteria

Compatibility adapters remain in place until all exit criteria are continuously satisfied:

1. grouped readiness is present across all supported launch-check consumers,
2. lifecycle compatibility paths are verified against grouped required/promoted-required semantics,
3. operator/admin guidance is no longer flat-check-first,
4. verifier and runtime validation gates remain consistently passing,
5. no critical surface requires legacy-only payload interpretation.

## Candidate-first readiness rollout governance (Steps 180-185)

### Lane-mode semantics for operator/admin interpretation

- `CANONICAL_ONLY`: launch authority expects canonical lane lead-readiness evidence.
- `CANDIDATE_ONLY`: candidate lane may satisfy lead readiness, but invariant safety checks remain required.
- `CANONICAL_OR_CANDIDATE`: either lane can satisfy lead readiness; selected-lane evidence must remain explicit in launch-check outputs.

### Invariant safety checks remain required in all lane modes

Regardless of selected lane, launch authority still requires:

- suppression/duplicate safety checks,
- deliverability/sendability floor enforcement,
- launch-authority required checks,
- required/promoted-required lifecycle gate semantics.

Optional-only advisories must not be interpreted as launch blockers unless policy-promoted.

### Downstream execution continuity contract

Candidate-first readiness must not produce hidden “ready but unsendable” states.

- `downstream_execution_continuity_ready` is treated as required launch authority evidence.
- Enrollment/send-path continuity must fail closed when required launch checks are no longer satisfied.
- Candidate-lane readiness without dispatch continuity evidence remains blocked for approve/activate outcomes.

### BUSINESS rollout constraints

- Candidate-first BUSINESS rollout remains opt-in via feature flag + allowlist controls.
- Default BUSINESS contracts remain unchanged unless candidate-first rollout eligibility is explicitly met.

### AGENCY rollout constraints and client-layer auditability

- `GOVERNED_AGENCY_CLIENT_LAUNCH` remains baseline governed contract.
- `GOVERNED_AGENCY_CANDIDATE_FIRST_LAUNCH` is a distinct explicit variant used only when agency rollout eligibility passes.
- Approval/activation transitions must emit immutable lifecycle evidence with:
  - actor identity/type,
  - tenant and client context,
  - policy contract + lane aggregation,
  - required/promoted-required traceability context.

### Candidate-first tranche success gates

1. **Phase 1 exit (BUSINESS opt-in):** candidate-first business stays opt-in; default contract behavior shows no regression.
2. **Phase 2 exit (continuity stability):** candidate-lane launches show stable downstream execution and no material send-path regression.
3. **Phase 3 exit (AGENCY governed rollout):** agency client-layer audit evidence passes governance signoff with immutable lifecycle traceability.

### Lane-aware required lead-card interpretation (Steps 188-190 alignment)

- Launch-check metadata must be interpreted directly from response contract fields:
  - `leadReadinessPriority`
  - `canonicalCheckTreatmentWhenCandidateSelected`
  - `leadReadinessDiagnostics`
- In candidate-first OR mode, when selected lane is candidate and treatment is `hide_from_required`, canonical lead failures remain auditable diagnostics but are not interpreted as primary required lead blockers.
- Required lead-card **Reason** and **Next action** should be selected from candidate-lane failing evidence when candidate lane is selected.
- Canonical failure detail remains available under secondary/expandable evidence for auditability and post-incident review.
- When both lanes fail (`selectedLane=none`), operator guidance must explicitly communicate that neither lane satisfies required lead readiness.

### Continuity authority clarification for lane-aware readiness

- Candidate-lane readiness independence from canonical materialization is a readiness-evaluation rule, not an authority bypass.
- `downstream_execution_continuity_ready` remains launch-critical required evidence.
- Candidate lane passing without dispatch continuity proof remains blocked for approve/activate outcomes.
- Launch authority remains anchored to required + promoted-required + continuity guardrails, not lane-selection alone.

### Rollout enforcement markers

- API launch-check payload exposes a dual-output bridge contract with deprecation-window and adapter-exit-criteria markers.
- Launch workspace and campaign detail legacy flat-check sections are explicitly labeled transitional fallback-only compatibility views.
- Retirement of legacy fallback rendering requires explicit exit-criteria signoff.

### Operator/admin UX transition playbook (Step 172)

- **Primary triage order:** required cards first, then policy-promoted optional blockers, then optional advisory context.
- **Compatibility view usage:** legacy flat checks are fallback/debug-only during rollout and should not be used as primary launch-go/no-go interpretation.
- **Sandbox interpretation:** sandbox rehearsal evidence may inform triage, but lifecycle approval/activation authority remains bound to live launch checks.
- **Lane nuance:** BUSINESS flows emphasize simplified/default-oriented UX; AGENCY flows emphasize richer governance/client-context visibility; both preserve identical readiness/lifecycle authority semantics.

### Group 7 final rollout governance, exit criteria, and controlled deprecation window (Step 173)

#### Compatibility window operating contract

- Grouped required/optional readiness taxonomy is canonical for launch interpretation.
- Legacy flat checks remain available as compatibility output during the transition window.
- Lifecycle approval/activation authority remains tied to required + promoted-required launch-check semantics.
- Compatibility fallbacks remain fallback-only and must not become a primary interpretation path.
- Group 7 verifier/runtime trust gates must stay green throughout rollout.

#### Exit criteria for legacy flat-check deprecation eligibility

Compatibility retirement may proceed only when all conditions are true:

1. Supported launch/detail/workspace consumers use grouped readiness as primary interpretation.
2. Lifecycle compatibility fallback paths are no longer required for supported flows.
3. Runtime validation matrix and Step 168-173 verifier chain remain consistently green.
4. Operator/admin transition guidance has been adopted operationally.
5. No active critical incident requires flat-check-first interpretation.

#### Controlled deprecation window and rollback posture

- **Eligibility phase:** criteria monitored while compatibility output remains enabled.
- **Controlled deprecation phase:** fallback-only compatibility views remain available for debug/incident handling while primary UX stays grouped-first.
- **Retirement decision gate:** explicit governance signoff required before removing fallback paths.
- **Rollback/pause trigger:** any verifier-chain regression, runtime matrix trust-gate regression, or incident requiring legacy-first interpretation pauses retirement and keeps compatibility output active.

