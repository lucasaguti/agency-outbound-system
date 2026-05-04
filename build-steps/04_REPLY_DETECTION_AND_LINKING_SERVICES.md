# AgencyOS v2 Phase 7 — Optional Test System, Replies, Telegram, Reply Window

This file is part of an additive coding-agent handoff pack. Phase 7 assumes Phases 1–6 are already implemented and verified.

Core Phase 7 rule: add optional B/DUAL candidate tests, reply detection/persistence, Telegram reply notifications, reply counts, and a per-campaign reply window. Do not implement candidate-test promotion, auto-replies, global inbox, reply classification automation, deliverability analytics, or multi-user inbox roles.


# 04 — Reply Detection and Linking Services

## Expected code changes

Yes.

## Purpose

Implement provider-abstracted inbound reply detection and linking. This step receives inbound events, persists raw events, attempts to match them to known outbound dispatch/campaign context, and creates or finds reply threads when matched.

## Implement service seams

Add or extend:

- `InboundReplyDetectionService`
- reply correlation/linking helper
- SendGrid inbound payload parser or provider adapter

## Required ingestion behavior

For every inbound provider event:

1. Parse the provider payload into normalized inbound fields.
2. Persist `InboundReplyDetectionEvent` with `status = RECEIVED` and raw payload.
3. Attempt to match by provider/thread evidence:
   - direct `providerMessageId` or `In-Reply-To` value matching prior `SendGridDispatchAttempt.providerMessageId` or `DispatchJob.providerMessageId`;
   - provider thread key if available;
   - known campaign sending identity plus candidate/email pairing as a fallback.
4. If matched, set detection event `status = LINKED` and populate matched campaign/dispatch/thread ids.
5. If unmatched, set `status = UNMATCHED` and preserve the raw event for later inspection.
6. If parsing/linking fails unexpectedly, set `status = FAILED` and store `failureReason` without dropping the raw event.

## Thread creation contract

When a match identifies a campaign/dispatch context and no existing thread is available:

- create a `ReplyThread` with:
  - campaign id;
  - outbound candidate id if known;
  - campaign/thread sending identity id;
  - originating dispatch job id if known;
  - provider thread key/root message id if available;
  - subject;
  - status `OPEN`.

The actual `ReplyMessage` creation may be implemented in this step if natural, but the full persistence/update behavior is finalized in Step 05.

## Non-blocking requirement

Reply detection must be robust:

- unmatched events are not errors;
- Telegram failure must not block reply persistence;
- malformed provider details should still preserve raw payload when possible.

## Do not

- Do not implement reply classification or auto-replies.
- Do not implement global inbox UI.
- Do not send Telegram notifications yet except through placeholders needed for Step 06.
- Do not send outbound replies yet.

## Verification

Add or update tests for:

- raw event is persisted;
- provider message id match links to dispatch/campaign context;
- unmatched event is stored as `UNMATCHED`;
- failed parse/link stores `FAILED` with reason;
- no Telegram dependency is required for linking.

Run:

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Required response

Report files changed, matching strategies implemented, tests added, and verification results.

## Stop point

Stop after reply detection/linking services. Do not add provider API routes or UI yet.
