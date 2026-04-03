# Step 63 Plan — UI UX Consistency RBAC Experience and Verification Rollout

## Scope Lock

- Execute Step 63 as a consistency and verification pass across Admin Operator Client surfaces
- Keep existing enterprise visual grammar
- Do not introduce consumer-style redesign patterns
- First implementation pass is locked to the high-value screen set only
- Defer additional audits beyond the high-value set to the rollout QA matrix phase

## Current Baseline Anchors

- Shell and nav foundation: [`ConsoleShell`](apps/web-console/src/components/shell/console-shell.tsx)
- Access guard baseline: [`SurfaceGuard`](apps/web-console/src/components/auth/surface-guard.tsx)
- Existing status chip behavior: [`StatusBadge`](apps/web-console/src/components/data-ops/status-badge.tsx)
- Route metadata and nav grouping: [`navigation-schema.ts`](apps/web-console/src/features/navigation/navigation-schema.ts)

## Workstreams

## A. Consistency Checklist Artifact

Create a reusable checklist markdown artifact for screen audits and release sign-off.

Planned file:

- [`plans/step63-consistency-checklist.md`](plans/step63-consistency-checklist.md)

Checklist sections:

- Shared shell and breadcrumb usage
- Header structure and action ordering
- List page structure
- Detail page structure
- State coverage loading empty success degraded error retry denied unauthenticated
- Mutation feedback standardization via shared components
- RBAC action visibility and link safety

## B. Shared Status Presentation Mapping

Create centralized semantic status mapping and adopt it in high-traffic status chips.

Planned files:

- [`status-presentation.ts`](apps/web-console/src/components/status/status-presentation.ts)
- [`StatusBadge`](apps/web-console/src/components/data-ops/status-badge.tsx)

Mapping categories:

- Operational health ok warn degraded down
- Workflow draft ready blocked active paused archived needs review
- Priority low medium high critical

## C. Pattern Audit and Alignment Across High-Value Screens

Normalize sequencing and state behavior across key screens.

Priority targets:

- Surface homes
  - [`AdminSurfacePage`](apps/web-console/src/app/(protected)/admin/page.tsx)
  - [`OperatorSurfacePage`](apps/web-console/src/app/(protected)/operator/page.tsx)
  - [`ClientSurfacePage`](apps/web-console/src/app/(protected)/client/page.tsx)
- Operator execution
  - [`ReplyQueueScreen`](apps/web-console/src/features/operator/reply-queue/reply-queue-screen.tsx)
  - [`ThreadDetailScreen`](apps/web-console/src/features/operator/thread-detail/thread-detail-screen.tsx)
- Admin control surfaces
  - [`ClientsListScreen`](apps/web-console/src/features/admin/clients/clients-list-screen.tsx)
  - [`CampaignsListScreen`](apps/web-console/src/features/admin/campaigns/campaigns-list-screen.tsx)
  - [`SystemOperationsScreen`](apps/web-console/src/features/system-operations/system-operations-screen.tsx)
- Client transparency
  - [`CampaignOverviewScreen`](apps/web-console/src/features/client/campaign-overview/campaign-overview-screen.tsx)
  - [`ClientReportsListScreen`](apps/web-console/src/features/client/reports/reports-list-screen.tsx)
  - [`ClientReportDetailScreen`](apps/web-console/src/features/client/reports/report-detail-screen.tsx)
  - [`HandoffLogScreen`](apps/web-console/src/features/client/handoffs/handoff-log-screen.tsx)

Alignment rules:

- Header then summary strip then filters then list then state messaging
- Use shared mutation and evidence patterns where mutations exist
- Keep spacing and border card treatment consistent

## D. RBAC Experience Refinements

Improve denied and fallback UX and remove ghost affordances.

Primary files:

- [`SurfaceGuard`](apps/web-console/src/components/auth/surface-guard.tsx)
- [`route-access.ts`](apps/web-console/src/lib/auth/route-access.ts)
- [`navigation-schema.ts`](apps/web-console/src/features/navigation/navigation-schema.ts)

Targets:

- Clarify denied route reason
- Add stronger fallback CTA destination language
- Ensure no links render to forbidden surface routes

## E. Rollout and Verification Artifacts

Create release artifacts for phased rollout and QA matrix.

Planned files:

- [`plans/step63-rollout-plan.md`](plans/step63-rollout-plan.md)
- [`plans/step63-qa-matrix.md`](plans/step63-qa-matrix.md)

## Verification Automation

Add step script plus package wiring.

Planned files:

- [`step63-ui-ux-consistency-rbac-experience-and-verification-rollout.js`](scripts/step63-ui-ux-consistency-rbac-experience-and-verification-rollout.js)
- [`package.json`](package.json)

Verification commands:

- `pnpm --filter @repo/web-console typecheck`
- `pnpm step63:ui-ux-consistency-rbac-experience-and-verification-rollout`

## First-Pass High-Value Scope Lock

- Admin
  - [`AdminSurfacePage`](apps/web-console/src/app/(protected)/admin/page.tsx)
  - [`ClientsListScreen`](apps/web-console/src/features/admin/clients/clients-list-screen.tsx)
  - [`CampaignsListScreen`](apps/web-console/src/features/admin/campaigns/campaigns-list-screen.tsx)
  - [`SystemOperationsScreen`](apps/web-console/src/features/system-operations/system-operations-screen.tsx)
- Operator
  - [`OperatorSurfacePage`](apps/web-console/src/app/(protected)/operator/page.tsx)
  - [`ReplyQueueScreen`](apps/web-console/src/features/operator/reply-queue/reply-queue-screen.tsx)
  - [`ThreadDetailScreen`](apps/web-console/src/features/operator/thread-detail/thread-detail-screen.tsx)
- Client
  - [`ClientSurfacePage`](apps/web-console/src/app/(protected)/client/page.tsx)
  - [`CampaignOverviewScreen`](apps/web-console/src/features/client/campaign-overview/campaign-overview-screen.tsx)
  - [`ClientReportsListScreen`](apps/web-console/src/features/client/reports/reports-list-screen.tsx)
  - [`ClientReportDetailScreen`](apps/web-console/src/features/client/reports/report-detail-screen.tsx)
  - [`HandoffLogScreen`](apps/web-console/src/features/client/handoffs/handoff-log-screen.tsx)

## Mermaid Overview

```mermaid
flowchart TD
  A[Checklist artifact] --> B[Status mapping centralization]
  B --> C[High value screen alignment]
  C --> D[RBAC UX refinement]
  D --> E[Rollout docs and QA matrix]
  E --> F[Step 63 verification script and typecheck]
```

## Completion Criteria

- Consistency checklist exists and is usable for future steps
- Shared status semantics centralized and adopted on key badges
- High-value screens follow standardized state and layout sequence
- RBAC denied fallback UX is explicit and actionably routed
- Rollout and QA artifacts are documented
- Step 63 verification script passes with typecheck

