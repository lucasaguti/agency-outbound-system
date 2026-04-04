# Step 69 — Operational Depth: Live-data Readiness + Read-only Surface Completion

## Objective

Standardize sparse/empty/degraded/read-only messaging across high-value operational surfaces so users can distinguish:

- Not-yet-populated data
- Awaiting first execution/run
- Intentional read-only posture
- Feature-gated/unavailable capabilities
- Dependency degradation
- Permission-scoped visibility

## Implemented taxonomy primitive

- Extended [`EmptyStatePanel`](apps/web-console/src/components/data-ops/empty-state-panel.tsx) with:
  - `state` taxonomy badge
  - `whyNow`
  - `whatChangesNext`
  - `nextSteps`
- State set:
  - `no_data_yet`
  - `awaiting_first_run`
  - `read_only_canary`
  - `feature_not_enabled`
  - `degraded_dependency`
  - `insufficient_permissions`

## Retrofitted surfaces

- [`LlmControlPlaneScreen`](apps/web-console/src/features/llm-control-plane/llm-control-plane-screen.tsx)
- [`CampaignEconomicsScreen`](apps/web-console/src/features/campaign-economics/campaign-economics-screen.tsx)
- [`CampaignEconomicsSnapshotDetailScreen`](apps/web-console/src/features/campaign-economics/campaign-economics-snapshot-detail-screen.tsx)
- [`ClientReportsListScreen`](apps/web-console/src/features/client/reports/reports-list-screen.tsx)
- [`ClientReportDetailScreen`](apps/web-console/src/features/client/reports/report-detail-screen.tsx)
- [`HandoffLogScreen`](apps/web-console/src/features/client/handoffs/handoff-log-screen.tsx)
- [`PreflightRunPanel`](apps/web-console/src/components/system-operations/preflight-run-panel.tsx)
- [`PreflightHistoryTable`](apps/web-console/src/components/system-operations/preflight-history-table.tsx)
- [`PreflightEvidenceTimeline`](apps/web-console/src/components/system-operations/preflight-evidence-timeline.tsx)
- [`CampaignDetailScreen`](apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx) (economics/composition/evaluation sparse states)

## RBAC-safe guidance posture

- No new privileged write actions were added.
- Next-step guidance remains informational and uses existing allowed deep links.
- Read-only intent is explicit where runtime policy/availability is non-live.

## QA checklist

1. Load each retrofitted screen with no data and verify taxonomy panel appears.
2. Trigger first-run scenarios and verify transition from `awaiting_first_run` to populated view.
3. Validate degraded/export-unavailable states in report detail.
4. Verify handoff timeline empty/readiness messaging appears when no milestones exist.
5. Confirm preflight panels render clear run-selection and no-history states.
6. Confirm campaign detail economics/composition empty states no longer look broken.

## Rollout notes

- This is a UX transparency hardening step; no API contract or migration changes.
- Uses existing UI component patterns and should be low-risk for role surfaces.
- Verifier script checks shared primitive and target-screen adoption markers.
