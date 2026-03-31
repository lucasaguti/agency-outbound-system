# Client Onboarding Checklist (Pilot)

## Purpose
Provide a deterministic onboarding sequence for pilot clients.

## Pre-checks
- [ ] Confirm `DATABASE_URL`, `REDIS_URL`, and `API_BASE` are set in the shell used for the pilot run.
- [ ] Confirm local/staging unified operational health is reachable at `GET /health`.
- [ ] Confirm health summary includes `dependencies`, `runtime`, `queues`, and `operational` dimensions.
- [ ] Confirm seed data has been applied with `pnpm db:seed`.

## Onboarding Steps
- [ ] Create or verify the client record for the pilot account.
- [ ] Create or verify the client profile with valid offer and ICP fields.
- [ ] Confirm at least one sending identity is linked to the client.
- [ ] Confirm qualification rules and contact import mapping are configured.
- [ ] Confirm campaign template/playbook dependencies exist.

## Exit Criteria
- [ ] Client readiness checks pass without manual DB edits.
- [ ] Client can progress through launch checks and enrollment flows.
- [ ] Evidence links captured (request IDs, logs, timestamps).
