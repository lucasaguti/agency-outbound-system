# Playbook Admin Governance and Rollout (Step 109)

## Purpose

Define operational policy for playbook administration now that [`Step 106`](../../Downloads/ai_build_steps/106_PLAYBOOK_ADMIN_CRUD_UI_API_PARITY_AND_ROUTE_WIRING.md:1), [`Step 107`](../../Downloads/ai_build_steps/107_PLAYBOOK_VERSION_AUTHORING_LIFECYCLE_ACTIONS_AND_IMMUTABILITY_AWARE_ADMIN_SURFACES.md:1), and [`Step 108`](../../Downloads/ai_build_steps/108_PLAYBOOK_CONSUMER_INTEGRATION_DEEP_LINKING_SELECTION_UX_AND_DEPENDENCY_VISIBILITY.md:1) are live in the admin control plane.

## Access and authority model

- Playbook mutation actions are **admin-only**.
- Operators and client users are expected to consume playbook-driven outcomes (campaign readiness/composition behavior), not mutate playbook state.
- Protected route surfaces must remain guarded by [`SurfaceGuard`](apps/web-console/src/app/(protected)/admin/playbooks/new/page.tsx:7) conventions on create/edit/version authoring pages.

## Playbook vs playbook version responsibilities

Use the base playbook record for stable business identity and long-lived metadata. Use versions for executable rules/config snapshots.

- **Playbook** owns durable identity:
  - Name
  - Description
  - Industry classification intent
  - High-level governance ownership
- **Playbook version** owns execution-ready policy:
  - Qualification/exclusion/sequence taxonomy JSON
  - QA/defaulting policies
  - Lifecycle state (`DRAFT`, `APPROVED`, `DEPRECATED`)

Operationally, campaigns should anchor to approved versions, not to mutable draft intent.

## Create/edit/delete rules

- Create playbooks when introducing a new strategic operating model.
- Edit playbooks for metadata corrections and non-execution identity changes.
- Delete playbooks only when no longer needed and after dependency review from the playbook detail dependency panel.
- Use explicit destructive confirmation (`window.confirm`) and catalog notice semantics to reduce accidental removals.

## Approve/deprecate workflow

1. Author a new version in draft state.
2. Validate configuration JSON and intended runtime behavior.
3. Approve the version once ready for campaign usage.
4. Deprecate prior versions only after replacement path is clear.

Approval/deprecation actions should be treated as release decisions because downstream campaign launch and composition behavior depends on them.

## Immutability guardrails

- Immutability guardrails are enforced by backend policy and surfaced in UI warning states.
- Admin UI should not assume mutability in advance; it should react to backend guardrail outcomes.
- If mutation fails with immutability reasons, treat that as policy protection (usually active campaign linkage) rather than transient UI error.

## Dependency impact map

Changes to playbooks/versions affect related admin domains:

- Templates
- Sequence presets
- Offers
- Campaign playbook-version selection
- Client records referencing industry playbooks

Use dependency counts and deep links on playbook detail before any lifecycle mutation.

## Recommended admin workflow

1. Create playbook.
2. Create version.
3. Approve version.
4. Attach related templates/presets/offers.
5. Use approved version in campaigns.

## Rollout and change-control notes

- Prefer introducing new versions over mutating established approved artifacts.
- Announce changes that alter qualification/sequence behavior before new campaign launches.
- During rollout windows, verify campaign creation UX still emphasizes approved-version choice.

## Rollback

If a newly approved version causes operational risk:

1. Stop selecting that version for new campaigns.
2. Approve a corrected replacement version.
3. Deprecate the problematic version when replacement is active.
4. Capture incident context and mitigation notes in normal operations logs/runbooks.

Rollback in this model is version-forward (replace/deprecate), not unsafe historical mutation bypass.

