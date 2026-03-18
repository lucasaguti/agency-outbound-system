# Step 15 verification guide

This script validates runtime hardening and key observability behaviors implemented in Step 15.

## Script

- `node services/api/scripts/verify-step15.js`

## What it validates

1. Health endpoint is reachable and returns operational payload.
2. Inbound parse flow works and creates reply + SLA records.
3. SLA refresh can drive:
   - nearing breach path
   - breached path
4. Complaint webhook can trigger campaign auto-pause.
5. Worker retry/dead-letter pattern is exercised by enqueueing an intentionally malformed job and observing failed state after retries.

## Required environment variables

- `DATABASE_URL`
- `API_BASE`
- `OPERATOR_EMAIL`
- `OPERATOR_PASSWORD`
- `REDIS_URL`
- `SENDGRID_PARSE_WEBHOOK_TOKEN`
- `SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY_FILE` (or the inline private key var)

## Example (Windows cmd.exe)

```bat
set DATABASE_URL=postgresql://postgres:postgres@localhost:5432/agency_outbound&& ^
set API_BASE=http://localhost:4000/api&& ^
set OPERATOR_EMAIL=admin@agencyos.local&& ^
set OPERATOR_PASSWORD=OperatorPass123!&& ^
set REDIS_URL=redis://localhost:6379&& ^
set SENDGRID_PARSE_WEBHOOK_TOKEN=verify-step12-token&& ^
set SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY_FILE=./tmp/sendgrid_private.pem&& ^
node services/api/scripts/verify-step15.js
```

## Operational notes

- If multiple API instances are running, point `API_BASE` to the instance that has the latest Step 15 code loaded.
- If the health response does not include `checks`, the script warns and continues to support older-but-running API processes.
- The script is designed for local verification and intentionally seeds test records.

