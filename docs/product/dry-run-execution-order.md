# Pilot Dry-Run Execution Order

## Objective
Provide deterministic command order for a full local/staging pilot rehearsal.

## Required Environment
- `DATABASE_URL`
- `REDIS_URL`
- `API_BASE`

## Execution Sequence
0. Start consolidated web frontend (single process for all surfaces):
   - `pnpm dev`
0a. Verify consolidated web namespaces from one process:
   - `pnpm run step18:frontend-smoke`
1. Seed baseline entities:
   - `pnpm db:seed`
2. Run preflight checks:
   - `pnpm run step16:preflight`
3. Run full Step 16 E2E orchestration:
   - `pnpm run step16:e2e`
4. Optional single-command dry run:
   - `pnpm run step16:pilot-dry-run`

## Determinism Notes
- Keep `API_BASE` constant throughout the run.
- Use one worker context aligned with the selected API target.
- Keep `STEP16_RUN_LABEL` stable when comparing repeated runs.
- Use one web process (`@repo/web-console`) for `/admin`, `/operator`, and `/client` route validation.

