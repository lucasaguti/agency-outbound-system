# Campaign Launch Checklist (Pilot)

## Purpose
Run deterministic launch checks before enabling sends, using required vs optional grouped readiness and campaign-policy promotion semantics.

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

## Exit Criteria
- [ ] One seeded campaign can be launched and enrolled.
- [ ] No policy guardrail violations remain.

