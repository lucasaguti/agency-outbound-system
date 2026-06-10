# Agency Outbound System

Agency Outbound System is a private pnpm/Turbo monorepo for a multi-tenant outbound operations platform. It contains the active web console, backend services, shared TypeScript packages, infrastructure notes, and transitional compatibility material used while moving from the v1.5 implementation toward the v2 architecture.

The system is intended to support agency outbound workflows such as campaign operations, candidate validation, sending identity setup, reply handling, runtime governance, and operator/client/admin console surfaces.

## Current Shape

- `apps/web-console` is the canonical frontend. It is a Next.js app with `/admin`, `/operator`, and `/client` route namespaces.
- `services/api` is the synchronous backend service. It uses NestJS and owns auth, API routes, webhooks, and orchestration entry points.
- `services/worker` processes queued asynchronous work.
- `services/scheduler` finds due work and enqueues scheduled jobs.
- `packages/config`, `packages/contracts`, and `packages/db` provide shared configuration, transport types, and database access.
- `packages/domain-v2`, `packages/application-v2`, `packages/contracts-v2`, `packages/verifiers-v2`, and `packages/migration-v1-to-v2` hold the v2 domain, use-case, contract, verification, and migration layers.
- `packages/adapters-v1-reference` and `transitional-compatibility` preserve legacy reference behavior during migration. These are not the preferred location for new product behavior.
- `docs` and `build-steps` contain architecture notes, operational references, rollout gates, and historical implementation plans.

## Repository Layout

```text
apps/                         Active frontend applications
services/                     Backend runtimes: API, worker, scheduler
packages/                     Shared libraries and v2 architecture packages
docs/                         Architecture and reference documentation
build-steps/                  Historical or staged implementation notes
infra/                        Local infrastructure notes and support files
transitional-compatibility/   Archived v1-era apps, docs, plans, and adapters
```

## Prerequisites

- Node.js compatible with the workspace dependencies
- pnpm 9
- PostgreSQL
- Redis
- Object storage compatible with the configured S3 settings
- Provider credentials only when running integrations that require them

Use `.env.example` as the variable-name reference. It intentionally contains blank values only. Do not commit `.env`, `exports.env`, or other local secret files.

## Basic Usage

Install dependencies:

```bash
pnpm install
```

Run the active web console in development:

```bash
pnpm dev
```

Build the active runtime targets:

```bash
pnpm build
```

Run TypeScript checks:

```bash
pnpm typecheck
```

Run individual packages or services with pnpm filters, for example:

```bash
pnpm --filter @repo/api dev
pnpm --filter @repo/worker dev
pnpm --filter @repo/scheduler dev
pnpm --filter @repo/web-console dev
```

## Methodology

- Prefer the active v2 packages for new domain, application, and contract work.
- Keep legacy behavior behind explicit adapter or transitional compatibility boundaries.
- Treat `apps/web-console` as the active frontend target unless a task specifically concerns archived apps.
- Keep runtime contracts and rollout gates documented in `docs/reference` or `docs/architecture`.
- Make operationally sensitive behavior auditable, gated, and testable before treating it as production-ready.
- Keep secrets in local environment files or deployment configuration, never in tracked source files.

## Documentation Map

- `docs/architecture/desired-state-canon-v2.md` describes the target v2 direction and active thin-shell contracts.
- `docs/reference/API_CONTRACTS.md`, `docs/reference/API_UI_REFERENCE.md`, and related files capture API, UI, data, and runtime contracts.
- `markdown.md` contains an as-built operating checklist for the broader system.
- Package-level READMEs document local responsibilities and migration boundaries.

## Limitations And Disclaimers

- This repository is private application code, not a reusable public framework.
- Some directories contain transitional or archived material retained for reference during migration.
- The v2 domain, verification, and migration packages are still evolving; confirm current rollout gates before relying on them for production behavior.
- Local development requires external infrastructure and environment-specific credentials that are not included in the repository.
- Historical build-step documents may describe intended or previous implementation phases. Prefer current source code and active reference docs when they disagree.
