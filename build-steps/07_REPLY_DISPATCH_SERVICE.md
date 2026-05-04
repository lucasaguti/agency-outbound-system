# AgencyOS v2 Phase 7 — Optional Test System, Replies, Telegram, Reply Window

This file is part of an additive coding-agent handoff pack. Phase 7 assumes Phases 1–6 are already implemented and verified.

Core Phase 7 rule: add optional B/DUAL candidate tests, reply detection/persistence, Telegram reply notifications, reply counts, and a per-campaign reply window. Do not implement candidate-test promotion, auto-replies, global inbox, reply classification automation, deliverability analytics, or multi-user inbox roles.


# 07 — Reply Dispatch Service

## Expected code changes

Yes.

## Purpose

Implement outbound replies from the per-campaign reply window using the same sending identity as the originating campaign/thread.

## Implement service seams

Add or extend:

- `ReplyDispatchService`
- SendGrid reply-send adapter method if not already available

## Validation

Admin may send an outbound reply only when:

- current user is authenticated admin;
- reply thread exists;
- thread belongs to a campaign;
- thread has a valid `sendingIdentityId`;
- sending identity is active and usable;
- SendGrid is configured/enabled;
- body text is not empty;
- campaign remains valid for reply continuity.

## Required send behavior

When admin sends a reply:

1. Load `ReplyThread` with campaign and sending identity.
2. Create `ReplyMessage` with:
   - `direction = OUTBOUND`
   - body/subject/from/to/thread headers
   - status pending according to repo convention, or `SENT`/`FAILED` after send
3. Create `ReplyDispatchAttempt` with provider `SENDGRID`.
4. Send via SendGrid using the thread/campaign sending identity.
5. Preserve provider threading details:
   - `inReplyToProviderMessageId` when available;
   - provider thread key or root message id when available;
   - resulting `providerMessageId`.
6. On success:
   - mark reply message `SENT`;
   - mark attempt `SENT`;
   - set `sentAt`;
   - update thread `lastMessageAt`;
   - update `CampaignReplySummary.outboundReplyCount`.
7. On failure:
   - mark reply message/attempt `FAILED`;
   - store failure reason;
   - do not corrupt existing inbound thread state.

## Do not

- Do not use a different sending identity than the thread/campaign origin.
- Do not implement auto-replies.
- Do not implement agent-generated response drafts.
- Do not implement reply classification.

## Verification

Add or update tests for:

- empty body rejected;
- inactive/invalid sending identity rejected;
- reply uses thread sending identity;
- provider message id is persisted;
- failed SendGrid attempt marks message failed without deleting thread/messages.

Run:

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Required response

Report files changed, SendGrid adapter behavior, tests added, and verification results.

## Stop point

Stop after reply dispatch service. Do not add APIs or UI yet.
