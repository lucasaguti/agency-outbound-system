# AgencyOS v2 Phase 7 — Optional Test System, Replies, Telegram, Reply Window

This file is part of an additive coding-agent handoff pack. Phase 7 assumes Phases 1–6 are already implemented and verified.

Core Phase 7 rule: add optional B/DUAL candidate tests, reply detection/persistence, Telegram reply notifications, reply counts, and a per-campaign reply window. Do not implement candidate-test promotion, auto-replies, global inbox, reply classification automation, deliverability analytics, or multi-user inbox roles.


# 06 — Telegram Reply Notification Service

## Expected code changes

Yes.

## Purpose

Implement Telegram notification records and non-blocking notification send behavior for inbound replies.

Telegram is a notification channel only. It must not become the reply surface.

## Implement service seams

Add or extend:

- `TelegramReplyNotificationService`
- Telegram provider adapter/client wrapper if not already present

## Required behavior

When an inbound reply is successfully linked and persisted:

1. Load global `TelegramIntegration` or equivalent provider config.
2. If Telegram is disabled or missing a target chat, create `TelegramReplyNotification` with `status = SKIPPED` and a reason in payload/failure details if useful.
3. If enabled, create `TelegramReplyNotification` with `status = QUEUED`.
4. Attempt send through Telegram provider.
5. On success, set `status = SENT`, `sentAt`, and snapshot payload.
6. On failure, set `status = FAILED`, `failedAt`, and `failureReason`.

## Notification payload should include

Use concise content suitable for a single-admin alert:

- campaign name/id;
- candidate/organization if known;
- reply sender email;
- subject;
- short body preview;
- link or path to `/app/campaigns/:id/replies` if app route URLs are available.

Do not include secrets or excessive raw payload.

## Failure policy

Telegram failure must never block:

- inbound detection event persistence;
- reply thread creation;
- reply message persistence;
- reply summary updates.

## Do not

- Do not implement Telegram action buttons.
- Do not implement Telegram-based reply sending.
- Do not implement per-campaign Telegram routing.
- Do not store raw bot tokens in plaintext if the repo supports secret refs.

## Verification

Add or update tests for:

- disabled Telegram creates skipped notification or no-op record according to repo convention;
- enabled Telegram sends notification;
- Telegram failure marks notification failed but reply remains persisted;
- payload contains campaign/thread link context but no secrets.

Run:

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Required response

Report files changed, Telegram config approach, tests added, and verification results.

## Stop point

Stop after Telegram notification service. Do not add APIs or UI yet unless minimal service exports are needed.
