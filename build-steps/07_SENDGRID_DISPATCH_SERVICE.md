# Phase 5 Build Step 07 — SendGrid Dispatch Service

## Code changes expected?

Yes.

## Purpose

Implement real outbound dispatch attempts through SendGrid, with durable attempt records and provider message ID capture.

## Prerequisites

- Step 06 message composition service complete
- Message artifacts can reach `SUCCEEDED`
- Dispatch jobs can reach `READY_TO_SEND`

## Supporting reference

Use:
- `reference/RUNTIME_SERVICE_CONTRACTS.md`
- `reference/VALIDATION_AND_STATE_RULES.md`

## Required implementation

Implement or extend:
- `SendGridDispatchService`
- send job handling for `SENDGRID_DISPATCH`
- `SendGridDispatchAttempt` persistence
- dispatch job status progression
- sequence/enrollment progression after successful send
- runtime event creation

## Required behavior

For a `READY_TO_SEND` dispatch job:
- validate campaign is `ACTIVE`
- validate candidate has sendable email
- validate sending identity is active/verified
- validate SendGrid configured/enabled
- create `SendGridDispatchAttempt`
- set job/attempt to `SENDING`
- send through SendGrid provider
- capture provider response and providerMessageId if available
- mark job/attempt `SENT` on success
- set job `sentAt`
- update enrollment progression
- write `SENT` event
- mark job/attempt `FAILED` with reason on failure
- refresh runtime summary if service exists or call seam

## Safety requirements

- Do not hardcode API keys.
- Do not send if provider disabled/missing.
- Prefer sandbox/test mode in non-production if available.
- Persist attempt/failure details without leaking secrets.

## Out-of-scope guardrails

Do not implement:
- reply ingestion
- SendGrid inbound parse/webhook handling
- Telegram alerts
- delivery analytics beyond provider response capture
- UI

## Verification

Run:
- unit tests with mocked SendGrid provider
- typecheck
- build

Do not require real email sends for automated verification unless the repo already has a safe test provider.

## Stop point

Stop after SendGrid dispatch service is implemented and verified.

## Final response requirements

Final response must include:
- files changed
- SendGrid provider behavior
- safety gating behavior
- verification commands and results
- blockers/deviations
