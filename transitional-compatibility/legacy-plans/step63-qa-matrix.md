# Step 63 QA Matrix

## Scope

- High-value first-pass screens only as defined in [`plans/step63-ui-ux-consistency-rbac-verification-rollout.md`](plans/step63-ui-ux-consistency-rbac-verification-rollout.md)
- Additional screens are tracked as post-pass follow-up

## Admin Checks

| Area | Screen | Check | Result |
|---|---|---|---|
| Header sequence | [`AdminSurfacePage`](apps/web-console/src/app/(protected)/admin/page.tsx) | Header + refresh + state blocks appear in consistent order | Pending |
| Degraded/error states | [`AdminSurfacePage`](apps/web-console/src/app/(protected)/admin/page.tsx) | Warning and error treatments use enterprise tone cards | Pending |
| Supporting links | [`AdminSurfacePage`](apps/web-console/src/app/(protected)/admin/page.tsx) | Supporting links remain in-surface and valid | Pending |

## Operator Checks

| Area | Screen | Check | Result |
|---|---|---|---|
| Header sequence | [`OperatorSurfacePage`](apps/web-console/src/app/(protected)/operator/page.tsx) | Header + refresh + state blocks appear in consistent order | Pending |
| Queue workbench consistency | [`ThreadDetailScreen`](apps/web-console/src/features/operator/thread-detail/thread-detail-screen.tsx) | Layout and action rails preserve standardized detail grammar | Pending |
| Queue list consistency | [`ReplyQueueScreen`](apps/web-console/src/features/operator/reply-queue/reply-queue-screen.tsx) | Header, summary, filters, list ordering consistent | Pending |

## Client Checks

| Area | Screen | Check | Result |
|---|---|---|---|
| Header sequence | [`ClientSurfacePage`](apps/web-console/src/app/(protected)/client/page.tsx) | Surface header appears before hero and state blocks | Pending |
| List consistency | [`CampaignOverviewScreen`](apps/web-console/src/features/client/campaign-overview/campaign-overview-screen.tsx) | Header/state/list ordering and table treatment consistent | Pending |
| List consistency | [`ClientReportsListScreen`](apps/web-console/src/features/client/reports/reports-list-screen.tsx) | Header/state/list ordering and table treatment consistent | Pending |
| Detail consistency | [`ClientReportDetailScreen`](apps/web-console/src/features/client/reports/report-detail-screen.tsx) | Summary-first detail sections and artifact area are stable | Pending |
| Handoff narrative consistency | [`HandoffLogScreen`](apps/web-console/src/features/client/handoffs/handoff-log-screen.tsx) | Hero, state handling, and timeline cards align with client grammar | Pending |

## RBAC and Navigation Safety Checks

| Area | Component | Check | Result |
|---|---|---|---|
| Denied UX clarity | [`SurfaceGuard`](apps/web-console/src/components/auth/surface-guard.tsx) | Denied copy includes requested surface and clear fallback action | Pending |
| Ghost navigation | [`RecentItemsMenu`](apps/web-console/src/features/navigation/RecentItemsMenu.tsx) | Inaccessible links are filtered by session access | Pending |
| Ghost navigation | [`PinnedItemsMenu`](apps/web-console/src/features/navigation/PinnedItemsMenu.tsx) | Inaccessible links are filtered by session access | Pending |
| Access helper correctness | [`canAccessPathname()`](apps/web-console/src/lib/auth/route-access.ts:53) | Surface-derived access decision behaves as expected | Pending |

## Status Semantics Checks

| Area | Component | Check | Result |
|---|---|---|---|
| Centralized mapping | [`status-presentation.ts`](apps/web-console/src/components/status/status-presentation.ts) | Health/workflow/priority status categories are mapped centrally | Pending |
| Status badge adoption | [`StatusBadge`](apps/web-console/src/components/data-ops/status-badge.tsx) | Badge uses centralized mapping with optional category | Pending |
| Health badge alignment | [`HealthStatusBadge`](apps/web-console/src/components/observability/health-status-badge.tsx) | Health badge uses centralized health semantics | Pending |

## Verification Evidence

| Command | Expectation | Result |
|---|---|---|
| `pnpm --filter @repo/web-console typecheck` | No TypeScript errors in web-console | Pending |
| `pnpm step63:ui-ux-consistency-rbac-experience-and-verification-rollout` | Step 63 verification script returns ok payload | Pending |

