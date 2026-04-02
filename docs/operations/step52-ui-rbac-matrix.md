# Step 52 UI RBAC Matrix (Steps 47–51 surfaces)

## Surface-level access

- `admin` surface: operator sessions with `ADMIN` role
- `operator` surface: operator sessions with `OPERATOR` or `ADMIN` role
- `client` surface: client sessions only

Reference implementation:
- `canAccessSurface(...)` in `apps/web-console/src/lib/auth/route-access.ts`
- `SurfaceGuard` in `apps/web-console/src/components/auth/surface-guard.tsx`

## Route/action matrix for newly added first-class surfaces

| Domain | Route / Action | Admin | Operator | Client |
|---|---|---:|---:|---:|
| Client Profiles | `/admin/client-profiles` list/detail/create/edit | ✅ | ❌ | ❌ |
| Templates | `/admin/templates` list/detail/create/edit + approve/archive | ✅ | ❌ | ❌ |
| Sequence Presets | `/admin/sequence-presets` list/detail/create/edit + approve/delete | ✅ | ❌ | ❌ |
| Suppressions | `/admin/suppressions` list/detail/create/edit/clear/delete | ✅ | ❌ | ❌ |
| Suppressions (operator mirror) | `/operator/suppressions` list/detail (read-only UI) | ✅* | ✅ | ❌ |
| Sequence Enrollments | `/admin/sequence-enrollments` list/detail/enroll/enqueue due work | ✅ | ❌ | ❌ |
| Campaign Economics | `/admin/campaigns/:campaignId/economics` list/generate/detail | ✅ | ❌ | ❌ |

`✅*` means admins can technically access operator surface via shared operator principal routing, but canonical ownership remains admin surface for these domains.

## Verification intent in Step 52

- Route presence checks for the new admin/operator route files
- Runtime auth checks for representative protected APIs (unauthenticated denied)
- Operator readable checks for approved read surfaces
- Aggregate smoke wiring for Steps 47–51

