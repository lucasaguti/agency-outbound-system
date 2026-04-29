# Campaign Launch Checklist (Pilot)

## Purpose
Run deterministic launch checks before enabling sends, using required vs optional grouped readiness and campaign-policy promotion semantics.

## Canon traceability and drift governance (Step 198)
- Desired-state architectural truth is defined in `desired-state-canon-v1_5.md`.
- Compatibility behavior in launch surfaces must be labeled **transitional compatibility**, not desired-state primary behavior.
- Any mismatch between current behavior and the canon is treated as **known drift** (implementation lag), not as architecture truth.
- Rollout/refactor changes must map back to canon clauses and explicitly call out any intentional temporary exceptions.
- Silent expansion of fallback behavior is prohibited; fallback paths require explicit governance labeling and exit criteria.

## Step 117 workspace governance
- Primary orchestration guidance: [Campaign Launch Workspace Rollout and Governance (Step 117)](./campaign-launch-workspace-rollout-and-governance.md)
- Use this checklist as concise launch preflight tracking; use the Step 117 guide for stage-model workflow, branch/return authoring rules, and command-center governance.

## Launch Preconditions
- [ ] Required categories are reviewed: `lead_readiness`, `message_readiness`, `delivery_readiness`, `launch_authority_readiness`.
- [ ] Optional categories are reviewed: `strategy_governance`, `copy_governance`, `playbook_governance`, `preset_governance`, `offer_governance`, `optimization_signals`.
- [ ] Policy contract and promotion behavior are understood for the campaign type/account context.

## Launch Validation
- [ ] Required readiness groups pass for current policy contract.
- [ ] Any promoted optional checks (policy-promoted to required) pass.
- [ ] Optional readiness groups are reviewed for advisory quality signals.
- [ ] Evaluation window and freeze-window constraints are valid.
- [ ] Sequence enrollment succeeds for expected contacts.
- [ ] Duplicate/suppressed contacts are blocked.

## Compatibility and rollout interpretation
- [ ] UI grouped readiness is treated as primary render path.
- [ ] Legacy flat check list is used only as temporary compatibility/fallback.
- [ ] Blocking decisions use required + promoted-required semantics, not optional-only failures.

## Group 3 defaulting validation checks (Steps 144-149)
- [ ] Business create/update path can omit explicit dependency IDs and rely on resolver-based auto-binding.
- [ ] Business advanced override path is available when explicit dependency control is needed.
- [ ] Agency create/detail still exposes explicit dependency assembly as primary UX.
- [ ] Resolved defaults provenance is inspectable from campaign detail surfaces.
- [ ] Sandbox/runtime evidence contains dependency snapshot + resolved-default provenance context.
- [ ] Defaulting behavior is interpreted as policy-driven governance, not UI-only hardcoded logic.

## Group 4 v1.5 launch-workspace UX validation checks (Steps 150-155)
- [ ] Required readiness uses fixed cards: Lead, Message, Delivery, Launch Authority.
- [ ] Required cards include per-card Reason and Next action guidance.
- [ ] Required-card evidence remains expandable and marks promoted optional checks as `PROMOTED REQUIRED`.
- [ ] Optional readiness remains separate from required readiness and is treated as advisory unless policy-promoted.
- [ ] BUSINESS optional section defaults to collapsed while remaining inspectable.
- [ ] AGENCY optional section defaults to visible for stronger governance visibility.
- [ ] BUSINESS create-to-launch path preserves minimal-input entry and launch workspace handoff links.
- [ ] AGENCY create path remains explicit for client-bound dependency assembly.
- [ ] Campaign detail and launch-workspace home messaging use v1.5 required-vs-optional semantics consistently.
- [ ] Grouped required/optional API envelope remains primary; legacy flat checks are compatibility-only.

## Group 5 agency client-layer validation checks (Steps 156-161)
- [ ] Agency-only client-layer policy boundaries are enforced for business-vs-agency contexts.
- [ ] Reports/weekly-summary contracts are guarded to agency campaign contexts only.
- [ ] Client portal retention remains enabled for intended agency contexts.
- [ ] Business ownership contexts are blocked from client portal/client-layer access.
- [ ] Admin client surfaces preserve agency workflows while business lanes avoid client-layer dependency assumptions.
- [ ] v1.5 product stance remains explicit: no full client-account product type parity track.
- [ ] Transition notes for retained client-principal/session behavior remain documented as contained compatibility, not expansion.
- [ ] Step 156-161 verifier/script wiring is present and runnable.

## Group 6 sandbox/materialization alignment validation checks (Steps 162-167)
- [ ] Sandbox authority contract remains advisory-only and `NO_DISPATCH`.
- [ ] Sandbox remains available for both BUSINESS and AGENCY campaign contexts.
- [ ] Sandbox signoff/completion does not imply approve/activate lifecycle authority.
- [ ] Launch checks remain lifecycle gate authority for approval and activation.
- [ ] `lead_materialization_complete` remains within required `lead_readiness` grouping.
- [ ] Launch workspace, campaign detail, and sandbox review use aligned lead-readiness/materialization reason/evidence language.
- [ ] Campaign-type-aware sandbox UX differences remain presentational and do not alter authority boundaries.
- [ ] Group 6 regression hardening verifier coverage is present.
- [ ] Step 162-167 verifier/script wiring is present and runnable.

## Group 7 consolidation validation checks (Steps 168-170)
- [ ] Dual-output migration bridge contract remains explicit and exposed in launch-check responses.
- [ ] Compatibility adapters remain marked as fallback-only during controlled deprecation.
- [ ] Exit criteria for compatibility retirement remain documented and machine-verified.
- [ ] Group 1-6 prerequisite verifier scripts remain present.
- [ ] Consolidated Group 7 verifier-suite guard (`step170`) is wired and runnable.
- [ ] Prior group verifiers remain prerequisites (not replaced) in rollout governance.

## Group 7 transition-state operator/admin UX guidance checks (Step 172)
- [ ] Required readiness cards are treated as primary launch triage for operator/admin workflows.
- [ ] Optional checks are treated as secondary unless policy-promoted to required.
- [ ] Legacy flat checks are documented as compatibility/fallback/debug context only.
- [ ] Sandbox findings are documented as advisory/no-dispatch and non-authoritative for approve/activate.
- [ ] BUSINESS vs AGENCY UX differences are documented without changing shared readiness/lifecycle authority foundations.
- [ ] Transition-state rollout playbook guidance is present in operator/admin documentation.

## Group 7 final rollout governance and controlled deprecation checks (Step 173)
- [ ] Compatibility-window contract remains explicit (grouped canonical, flat compatibility retained, lifecycle required/promoted-required authority).
- [ ] Legacy deprecation exit criteria remain documented and all-conditions-required.
- [ ] Controlled deprecation window includes rollback/pause triggers.
- [ ] Step 168-173 verifier scripts and package wiring are present and runnable.
- [ ] Runtime matrix trust-gate references include final Group 7 governance convergence expectations.

## Candidate-first readiness rollout checks (Steps 180-185)

### Lane-mode interpretation
- [ ] `CANONICAL_ONLY`: canonical lead-readiness lane is required and candidate lane does not satisfy launch authority.
- [ ] `CANDIDATE_ONLY`: candidate lane is authoritative for lead readiness; invariant safety checks still remain required.
- [ ] `CANONICAL_OR_CANDIDATE`: either lane may satisfy lead readiness, with explicit selected-lane evidence captured in launch checks.
- [ ] Policy metadata is interpreted directly from launch response: `leadReadinessPriority` and `canonicalCheckTreatmentWhenCandidateSelected`.

### Invariant safety checks (required regardless of lane)
- [ ] Suppression/duplicate protections pass and remain required even when candidate lane is selected.
- [ ] Deliverability/sendability floors remain enforced as required checks.
- [ ] Launch-authority required checks remain authoritative for approve/activate transitions.

### Downstream continuity expectations
- [ ] Candidate-first readiness does not create hidden "ready but unsendable" states.
- [ ] `downstream_execution_continuity_ready` passes before approval/activation outcomes are treated as valid for live execution continuity.
- [ ] Sequence enrollment attempts fail closed when launch checks required gate semantics are no longer satisfied.
- [ ] Candidate-lane independence from canonical materialization is allowed for readiness evaluation, but dispatch authority still remains blocked without continuity proof.

### Lead-card interpretation and diagnostics guardrails
- [ ] When selected lane is candidate, lead-card primary Reason and Next action are candidate-lane-derived (not canonical-first wording).
- [ ] Canonical lead failures may still appear as secondary diagnostics evidence for auditability and post-run review.
- [ ] In OR mode with candidate selected and policy treatment `hide_from_required`, canonical lead checks are not interpreted as primary required blockers.
- [ ] In dual-lane failure (`selectedLane=none`), operator guidance explicitly states that neither lane currently satisfies required lead readiness.

### BUSINESS rollout governance
- [ ] Candidate-first BUSINESS contract remains opt-in via feature flag/allowlist controls.
- [ ] Default BUSINESS contracts (`MINIMAL_BUSINESS_LAUNCH`, `GUIDED_BUSINESS_LAUNCH`) retain non-candidate-first defaults unless explicitly enabled.

### AGENCY rollout governance
- [ ] `GOVERNED_AGENCY_CLIENT_LAUNCH` remains preserved as baseline governed agency contract.
- [ ] `GOVERNED_AGENCY_CANDIDATE_FIRST_LAUNCH` is used only when explicit agency rollout eligibility is satisfied.
- [ ] Approval/activation lifecycle events include client-layer traceability evidence: actor, tenant/client context, contract id, required/promoted context, and lane aggregation.

### Phase success / exit gates
- [ ] **Phase 1 (BUSINESS opt-in) exit:** candidate-first business remains opt-in only and default contract behavior shows no regression.
- [ ] **Phase 2 (candidate-lane continuity) exit:** candidate-lane launches maintain stable downstream execution and no material activation/send-path regression.
- [ ] **Phase 3 (AGENCY governed rollout) exit:** agency client-layer audits pass with immutable lifecycle evidence and governance signoff.

## Exit Criteria
- [ ] One seeded campaign can be launched and enrolled.
- [ ] No policy guardrail violations remain.

