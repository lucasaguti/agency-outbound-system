# desired-state-canon-v2

> Placeholder canon for v2 rollout.

This file will become the active v2 desired-state source of truth.

During reset:

- Preserve platform stability shell.
- Keep tenancy/client-anchor/policy seams explicit.
- Prevent grouped-vs-flat and compatibility-overreach regressions.

## Active thin-shell runtime contract

- Canonical API probe is [`/api/health`](services/api/src/modules/health/health.controller.ts:4).
- Legacy status/preflight surfaces such as `/api/system/health` and `/api/system/preflight/latest` are explicitly retired during reset.
- UI must not poll retired legacy runtime endpoints from active routes.

## Active UI contract

- Active web UI is a thin shell only: root informational surface and reset notice pages.
- Legacy product routes/features are quarantined under transitional compatibility paths and excluded from active compile/runtime.

