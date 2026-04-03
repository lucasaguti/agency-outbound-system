# Step 64 — Production Runtime Hardening and Environment Guardrails

## Purpose

Enforce fail-closed runtime behavior for staging and production so outbound delivery and internal protected endpoints cannot run with implicit dev defaults.

## Environment policy

- `APP_ENV=local`
  - Mock paths are allowed only when explicit overrides are enabled.
- `APP_ENV=staging|production`
  - Mock and dev-token behavior is forbidden.
  - Missing/invalid provider or internal tokens are treated as runtime policy failures.

## New explicit guardrail flags

- `ALLOW_MOCK_EMAIL_DELIVERY` (default: `false`)
- `ALLOW_DEV_INTERNAL_TOKENS` (default: `false`)
- `ALLOW_MOCK_LLM_RUNTIME` (default: `false`)

## Required secrets

- `LLM_EXECUTION_INTERNAL_TOKEN`
- `OUTBOUND_COMPOSITION_INTERNAL_TOKEN`
- `WEEKLY_REPORT_INTERNAL_TOKEN`
- `SENDGRID_API_KEY` (required unless `APP_ENV=local` and `ALLOW_MOCK_EMAIL_DELIVERY=true`)

## Reason-code semantics

- `provider_config_missing`
- `provider_config_invalid`
- `internal_token_missing`
- `internal_token_invalid`
- `mock_mode_forbidden`
- `runtime_policy_violation`

These codes are surfaced in preflight/readiness and should be treated as deployment blockers in staging/production.

## Rollout sequence

1. Set required tokens/secrets in secret manager for staging and production.
2. Keep all `ALLOW_*` flags disabled in staging/production.
3. Deploy API + worker + scheduler.
4. Run preflight and confirm no runtime guardrail failures.
5. Validate worker internal endpoint calls and outbound delivery path.

## Validation commands

- `pnpm --filter @repo/config typecheck`
- `pnpm --filter @repo/api typecheck`
- `pnpm --filter @repo/worker typecheck`
- `pnpm verify:step64-runtime-hardening`

