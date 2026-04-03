# Step 63 Rollout Plan

## Goal

Roll out UI/UX consistency, RBAC experience refinements, and verification for the Step 63 high-value surface set.

## Locked Implementation Scope

- High-value screens only from [`plans/step63-ui-ux-consistency-rbac-verification-rollout.md`](plans/step63-ui-ux-consistency-rbac-verification-rollout.md)
- Additional surfaces are deferred to QA matrix follow-up

## Phase Plan

### Phase 1 — Shared primitives and safety guards

- Centralize status semantics in [`status-presentation.ts`](apps/web-console/src/components/status/status-presentation.ts)
- Route status badge rendering through [`StatusBadge`](apps/web-console/src/components/data-ops/status-badge.tsx)
- Align health status tone behavior in [`HealthStatusBadge`](apps/web-console/src/components/observability/health-status-badge.tsx)
- Add path-level access helper in [`canAccessPathname()`](apps/web-console/src/lib/auth/route-access.ts:53)

Exit criteria:

- Shared status mapping compiles and is used by key badges
- Health and workflow status tone behavior is deterministic

### Phase 2 — RBAC UX and ghost-navigation hardening

- Improve denied fallback wording in [`SurfaceGuard`](apps/web-console/src/components/auth/surface-guard.tsx)
- Filter recent item links by access in [`RecentItemsMenu`](apps/web-console/src/features/navigation/RecentItemsMenu.tsx)
- Filter pinned item links by access in [`PinnedItemsMenu`](apps/web-console/src/features/navigation/PinnedItemsMenu.tsx)

Exit criteria:

- Denied screens show explicit requested/allowed context
- No inaccessible recent/pinned links appear for current session

### Phase 3 — High-value page-sequence normalization

- Ensure top-level header/action sequence consistency for key pages
- Align client home ordering in [`ClientSurfacePage`](apps/web-console/src/app/(protected)/client/page.tsx)

Exit criteria:

- High-value pages follow standardized top-of-page structure

### Phase 4 — Verification and release gate

- Add Step 63 verification script
- Wire root package command
- Run typecheck and step verification

Exit criteria:

- Typecheck passes
- Step 63 script passes

## Release Gate Checklist

- [ ] Status semantics centralized and adopted
- [ ] RBAC fallback and ghost-navigation protections applied
- [ ] High-value pages audited against Step 63 checklist
- [ ] Verification script and package wiring merged
- [ ] Typecheck and step script outputs captured

