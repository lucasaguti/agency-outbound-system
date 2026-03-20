# Web Frontend Cutover and Decommission Policy (Step 18)

## Canonical frontend artifact
- Canonical web frontend package: `apps/web-console` (`@repo/web-console`)
- Canonical route namespaces served from one Next.js process:
  - `/admin`
  - `/operator`
  - `/client`

## Deployment topology
- Frontend remains a separate service/artifact from API and background workers.
- Expected runtime topology for V1:
  - one frontend artifact: `@repo/web-console`
  - API service (`services/api`)
  - worker service (`services/worker`)
  - scheduler service (`services/scheduler` where applicable)

## Legacy frontend decommission state
The following packages are archived placeholders only and are no longer active runtime targets:
- `apps/web-admin`
- `apps/web-operator`
- `apps/web-client-portal`

Each legacy package is intentionally reduced to archival metadata files only:
- `package.json`
- `next.config.mjs`
- `tsconfig.json`
- `README.md`

No new feature work may be added to legacy frontend packages.

## Canonical commands
- Develop consolidated frontend:
  - `pnpm dev`
- Build consolidated frontend:
  - `pnpm build`
- Start consolidated frontend:
  - `pnpm run start:web`
- Optional workspace-wide orchestration excluding archived frontends:
  - `pnpm run dev:all`
  - `pnpm run build:all`

## Smoke verification
Use consolidated route smoke verification only:
- `pnpm run step18:frontend-smoke`

Optional target override:
- `WEB_CONSOLE_BASE_URL=http://localhost:3000 pnpm run step18:frontend-smoke`
