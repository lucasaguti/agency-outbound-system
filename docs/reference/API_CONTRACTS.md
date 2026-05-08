# Phase 3 API Contracts

All Phase 3 APIs must be protected by Phase 1 admin authentication.

## Authentication/session operational semantics (current)

- API auth uses server-issued session cookie from [`AuthService.login()`](services/api/src/modules/auth/auth.service.ts:89) via [`setSessionCookie()`](services/api/src/modules/auth/auth.service.ts:299).
- Cookie policy is environment-sensitive:
  - production (`secure=true`): `sameSite=none`
  - development: `sameSite=lax`
- Login route contract remains [`POST /api/auth/login`](services/api/src/modules/auth/auth.controller.ts:13).
- Session resolution for protected APIs uses [`resolveContextFromSessionId()`](services/api/src/modules/auth/auth.service.ts:207) through [`SessionAuthGuard`](services/api/src/modules/auth/session-auth.guard.ts:27).

### Hosted cross-origin web-console note

- In split-host deployments (UI and API on different origins), do not assume Next middleware cookie visibility on UI origin for API-origin cookies.
- Protected-route enforcement should be based on backend session authorization outcomes (401/403 handling) rather than frontend middleware-only cookie presence assumptions.

Do not expose public launch, readiness, or lane-input mutation APIs.

## GET /api/campaigns/:id/workspace

Returns the complete workspace payload:
- campaign basics
- selected substrate components
- dispatch schedule
- lane inputs
- latest readiness snapshot/checks
- latest launch record
- future section metadata

## PATCH /api/campaigns/:id/basics

Updates:
- campaign name
- lane mode
- timezone
- dispatch days
- daily dispatch target

Rules:
- validate all fields
- recompute readiness after update or mark readiness stale using repo convention
- lane mode changes must affect required lane inputs

## PATCH /api/campaigns/:id/components

Updates:
- playbook
- offer
- sequence preset
- resolved sequence where needed
- geographic coverage
- template assignments
- sending identity selection

Rules:
- sequence preset changes should keep sequence resolution consistent with Phase 2 sequence-resolution rules
- recompute readiness after update or mark readiness stale using repo convention

## PATCH /api/campaigns/:id/lane-inputs

Updates lane-specific input metadata:
- CSV upload reference/metadata for A or DUAL
- discovery config for B or DUAL

Rules:
- do not parse or normalize candidates
- do not populate candidate pool
- validate lane-specific required shape
- recompute readiness after update or mark readiness stale

## GET /api/campaigns/:id/readiness

Returns latest readiness snapshot and checks. May compute if none exists.

## POST /api/campaigns/:id/validate-readiness

Explicit recompute trigger. Returns fresh snapshot and checks.

## POST /api/campaigns/:id/launch

Creates a launch record if readiness passes.

Rules:
- recompute readiness or verify latest snapshot freshness before accepting
- if not ready, return validation error with blockers
- if ready:
  - create CampaignLaunchRecord
  - create LaunchRecordEvent entries
  - set campaign status to `LAUNCHED`
  - set `launchedAt`
  - set `latestLaunchRecordId`
- do not create candidate jobs
- do not create dispatch jobs
- do not send emails

## GET /api/campaigns/:id/launch-records

Returns launch history and event summaries.
