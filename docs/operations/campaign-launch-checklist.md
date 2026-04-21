# Campaign Launch Checklist (Pilot)

## Purpose
Run deterministic launch checks before enabling sends.

## Step 117 workspace governance
- Primary orchestration guidance: [Campaign Launch Workspace Rollout and Governance (Step 117)](./campaign-launch-workspace-rollout-and-governance.md)
- Use this checklist as concise launch preflight tracking; use the Step 117 guide for stage-model workflow, branch/return authoring rules, and command-center governance.

## Launch Preconditions
- [ ] Client profile readiness is complete.
- [ ] Offer profile/readiness is complete.
- [ ] Sending identity readiness is complete.
- [ ] Contacts imported and qualified.
- [ ] Sequence preset/template dependencies are present.

## Launch Validation
- [ ] Campaign launch checks pass without override.
- [ ] Evaluation window and freeze-window constraints are valid.
- [ ] Sequence enrollment succeeds for expected contacts.
- [ ] Duplicate/suppressed contacts are blocked.

## Exit Criteria
- [ ] One seeded campaign can be launched and enrolled.
- [ ] No policy guardrail violations remain.

