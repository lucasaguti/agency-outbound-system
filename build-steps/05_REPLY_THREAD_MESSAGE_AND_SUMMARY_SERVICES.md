# AgencyOS v2 Phase 7 — Optional Test System, Replies, Telegram, Reply Window

This file is part of an additive coding-agent handoff pack. Phase 7 assumes Phases 1–6 are already implemented and verified.

Core Phase 7 rule: add optional B/DUAL candidate tests, reply detection/persistence, Telegram reply notifications, reply counts, and a per-campaign reply window. Do not implement candidate-test promotion, auto-replies, global inbox, reply classification automation, deliverability analytics, or multi-user inbox roles.


# 05 — Reply Thread, Message, and Summary Services

## Expected code changes

Yes.

## Purpose

Implement the core reply persistence layer: thread creation/update, inbound/outbound message records, and campaign-level reply summary counts.

## Implement service seams

Add or extend:

- `ReplyThreadService`
- `ReplyMessageService`
- `CampaignReplySummaryService`

## Inbound reply persistence

When a linked inbound reply is available:

1. Find or create the campaign `ReplyThread`.
2. Create `ReplyMessage` with:
   - `direction = INBOUND`
   - `status = RECEIVED`
   - provider message id / in-reply-to values if available
   - sender/recipient/subject/body
   - `receivedAt`
   - `sourceDetectionEventId`
   - `sourceDispatchJobId` if known
3. Update thread:
   - `firstInboundAt` if empty;
   - `lastMessageAt`;
   - status remains `OPEN` unless explicitly closed later.
4. Update `CampaignReplySummary` counts.

## Summary behavior

Maintain a per-campaign summary with:

- total reply thread count;
- open reply thread count;
- inbound reply count;
- unread inbound reply count;
- outbound reply count;
- last reply time.

If the repo has an existing read/unread mechanism, integrate with it. Otherwise implement a simple unread inbound count that can be cleared later by an explicit read action or by opening/viewing the thread if that is the app convention.

## Outbound message persistence

Provide service functionality to create an outbound reply message record in `QUEUED`/pending semantics if the repo supports it, or directly as `SENT`/`FAILED` after Step 07 dispatch. Keep this layer provider-agnostic.

## Do not

- Do not implement SendGrid outbound reply sending yet; that is Step 07.
- Do not implement auto-replies.
- Do not implement reply classification.
- Do not implement global inbox.

## Verification

Add or update tests for:

- inbound message creates/updates thread;
- campaign reply summary counts update correctly;
- unread inbound count increments for inbound replies;
- outbound messages do not use the wrong campaign or sending identity context.

Run:

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Required response

Report files changed, summary semantics chosen, tests added, and verification results.

## Stop point

Stop after reply thread/message/summary services. Do not add Telegram, outbound send, APIs, or UI yet.
