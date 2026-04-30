# Step 63 Consistency Checklist

## Usage

- Scope: Admin, Operator, Client surfaces in [`apps/web-console/src/app/(protected)`](apps/web-console/src/app/(protected))
- Run this checklist during Step 63 rollout and before sign-off
- Mark each item per screen as Pass, Needs Fix, Not Applicable

## Screen Inventory

### Shared shell and guards

- [`ConsoleShell`](apps/web-console/src/components/shell/console-shell.tsx)
- [`SurfaceGuard`](apps/web-console/src/components/auth/surface-guard.tsx)
- [`ProtectedBoundary`](apps/web-console/src/components/auth/protected-boundary.tsx)
- [`navigation-schema.ts`](apps/web-console/src/features/navigation/navigation-schema.ts)
- [`route-access.ts`](apps/web-console/src/lib/auth/route-access.ts)

### Admin high-value screens

- [`AdminSurfacePage`](apps/web-console/src/app/(protected)/admin/page.tsx)
- [`ClientsListScreen`](apps/web-console/src/features/admin/clients/clients-list-screen.tsx)
- [`CampaignsListScreen`](apps/web-console/src/features/admin/campaigns/campaigns-list-screen.tsx)
- [`ClientDetailScreen`](apps/web-console/src/features/admin/clients/client-detail-screen.tsx)
- [`CampaignDetailScreen`](apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx)

### Operator high-value screens

- [`OperatorSurfacePage`](apps/web-console/src/app/(protected)/operator/page.tsx)
- [`ReplyQueueScreen`](apps/web-console/src/features/operator/reply-queue/reply-queue-screen.tsx)
- [`ThreadDetailScreen`](apps/web-console/src/features/operator/thread-detail/thread-detail-screen.tsx)
- [`QualificationQueueScreen`](apps/web-console/src/features/qualification/qualification-queue-screen.tsx)

### Client high-value screens

- [`ClientSurfacePage`](apps/web-console/src/app/(protected)/client/page.tsx)
- [`CampaignOverviewScreen`](apps/web-console/src/features/client/campaign-overview/campaign-overview-screen.tsx)
- [`ClientReportsListScreen`](apps/web-console/src/features/client/reports/reports-list-screen.tsx)
- [`ClientReportDetailScreen`](apps/web-console/src/features/client/reports/report-detail-screen.tsx)
- [`HandoffLogScreen`](apps/web-console/src/features/client/handoffs/handoff-log-screen.tsx)

## Per-Screen Checklist

For each screen in this file, validate the following in order.

### 1 Header consistency

- Page uses one primary header block near top
- Title and intent are clear and role-appropriate
- Primary actions are right-aligned and ordered by importance
- Helper copy is concise and operational

### 2 State model completeness

- Loading state is visible and non-jarring
- Empty state provides next action or explanation
- Success state presents primary content without visual clutter
- Error state includes retry path where applicable
- Degraded state uses warning tone and explains impact
- Unauthorized or denied state is explicit and safe

### 3 List and table consistency

- Sequence is header then summary then filter bar then table/list then state notices
- Column labels are clear and stable
- Row-level actions are consistently positioned
- Horizontal overflow wrappers exist for wide tables

### 4 Detail-page consistency

- Detail header includes object identity and key status
- Three-column or equivalent purpose structure is preserved where applicable
- Related objects use safe links with surface-aware fallback behavior
- Mutation panels are grouped and titled with action intent

### 5 Mutation feedback behavior

- Success feedback appears in predictable location
- Error feedback is specific and actionable
- Post-mutation refresh behavior is deterministic
- No stale success messages persist after route changes

### 6 Status semantics

- Status labels are normalized and understandable
- Badge tones follow centralized semantic mapping
- Status usage is consistent for equal meaning across surfaces

### 7 RBAC and navigation safety

- No ghost navigation to inaccessible destinations
- Access-denied copy states what is blocked and what is allowed next
- Fallback CTA points to role-appropriate default route
- Cross-surface related links degrade safely when access is missing

## Sign-Off Matrix

Use this matrix to capture results.

| Surface | Screen | Header | States | List or Detail | Mutation | Status Semantics | RBAC Safety | Result |
|---|---|---|---|---|---|---|---|---|
| Admin | Home |  |  |  |  |  |  |  |
| Admin | Clients list |  |  |  |  |  |  |  |
| Admin | Campaigns list |  |  |  |  |  |  |  |
| Admin | Client detail |  |  |  |  |  |  |  |
| Admin | Campaign detail |  |  |  |  |  |  |  |
| Operator | Home |  |  |  |  |  |  |  |
| Operator | Reply queue |  |  |  |  |  |  |  |
| Operator | Thread detail |  |  |  |  |  |  |  |
| Operator | Qualification queue |  |  |  |  |  |  |  |
| Client | Home |  |  |  |  |  |  |  |
| Client | Campaign list |  |  |  |  |  |  |  |
| Client | Reports list |  |  |  |  |  |  |  |
| Client | Report detail |  |  |  |  |  |  |  |
| Client | Handoff log |  |  |  |  |  |  |  |

## Release Gate

- All high-value screens are Pass or have tracked fixes
- Any Needs Fix item has an owner and patch reference
- RBAC safety checks are complete across all three surfaces
- Verification script and typecheck results are attached in rollout notes
