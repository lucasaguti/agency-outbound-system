# Data Ops Control Surfaces Guide (Step 26)

## Purpose
Step 26 promotes contacts, accounts, qualification, and lead-pool backend capabilities into first-class operator/admin control surfaces in web-console.

## Access model
- `ADMIN` and `OPERATOR` can access all new control surfaces.
- `CLIENT` is intentionally blocked.

## New surfaces

### Contacts
- `/operator/contacts`
- `/operator/contacts/[contactId]`
- `/admin/contacts`
- `/admin/contacts/[contactId]`

Use these pages to:
- inspect sendability and suppression state
- review qualification history in-contact context
- trace linked account, threads, and handoffs
- inspect source provenance on detail view

### Accounts
- `/operator/accounts`
- `/operator/accounts/[accountId]`
- `/admin/accounts`
- `/admin/accounts/[accountId]`

Use these pages to:
- inspect fit status and geography/segment context
- view linked contacts and activity saturation
- verify campaign linkage and account metadata

### Qualification queue + review
- `/operator/qualification`
- `/operator/qualification/[recordId]`
- `/admin/qualification`
- `/admin/qualification/[recordId]`

Behavior:
- queue/list supports result + campaign/client + buyer-role/search filters
- default queue ordering prioritizes `REVIEW_REQUIRED`
- detail page supports deterministic review action (`APPROVED`, `REJECTED`, `REVIEW_REQUIRED`) with optional review reason
- mutation result panel renders retry/error/success

### Lead-pool snapshots
- `/operator/lead-pool`
- `/operator/lead-pool/[snapshotId]`
- `/admin/lead-pool`
- `/admin/lead-pool/[snapshotId]`

Use these pages to:
- track exhaustion warning state (`NORMAL`, `WATCH`, `CONSTRAINED`, `EXHAUSTED`)
- inspect contacted/remaining pool counters and cooldown pressure
- review reply saturation indicators and campaign context

## Verification

### Script
Run:

`pnpm step26:data-ops-control-surfaces-smoke`

The script validates:
1. contacts list + detail
2. accounts list + detail
3. qualification list + detail
4. qualification review queue endpoint
5. qualification review mutation (with deterministic revert)
6. lead-pool list + detail

### Build and typecheck
Use scoped web-console checks as canonical signal for Step 26 UI rollout:

- `pnpm --filter @repo/web-console typecheck`
- `pnpm --filter @repo/web-console build`

## Operational notes
- If API runtime is unavailable, smoke scripts can fail with network/connection errors (`ECONNREFUSED`).
- This step is intentionally read-first plus qualification review actions only; no import/upsert entrypoint UI is introduced.

