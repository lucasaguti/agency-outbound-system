# AgencyOS v2 Phase 7 — Optional Test System, Replies, Telegram, Reply Window

This file is part of an additive coding-agent handoff pack. Phase 7 assumes Phases 1–6 are already implemented and verified.

Core Phase 7 rule: add optional B/DUAL candidate tests, reply detection/persistence, Telegram reply notifications, reply counts, and a per-campaign reply window. Do not implement candidate-test promotion, auto-replies, global inbox, reply classification automation, deliverability analytics, or multi-user inbox roles.


# 10 — Dashboard Reply Counts and Reply Window UI

## Expected code changes

Yes.

## Purpose

Add reply visibility to the dashboard and implement the per-campaign reply window.

## Dashboard updates

On the first page after login, add reply counts to campaign rows and top-level summary cards.

Campaign row additions:

- total replies;
- unread inbound replies;
- last reply time;
- `View replies` link/button to `/app/campaigns/:id/replies`.

Top-level cards recommended:

- campaigns with unread replies;
- total unread replies;
- replies today.

Important: counts only. Do not turn the main dashboard into a full inline inbox.

## Campaign workspace reply summary panel

Add a small reply summary card in the campaign workspace runtime area:

- total replies;
- unread replies;
- latest reply timestamp;
- button/link to open reply window.

## Reply window route

Implement route equivalent to:

- `/app/campaigns/:id/replies`

## Reply window layout

Left column:

- thread list;
- candidate/organization if known;
- subject;
- last message timestamp;
- unread state.

Main thread panel:

- thread header;
- subject;
- sending identity label shown as read-only context;
- candidate/organization context if known;
- message timeline with inbound/outbound messages;
- timestamps and status;
- plain text reply composer;
- send button.

## UX states

Support:

- loading;
- empty state;
- unread highlighted;
- send in progress;
- send failed;
- linked reply with Telegram failure badge if surfaced by API.

## Composer rule

The composer must always use the same sending identity as the campaign/thread origin. It must not offer arbitrary sending identity switching.

## Do not

- Do not implement global cross-campaign inbox.
- Do not implement reply assignment, classification, intent tagging, SLA tracking, or auto-drafts.
- Do not implement Telegram action buttons.
- Do not add reply counts that imply deliverability analytics.

## Verification

Add or update UI tests if available:

- dashboard shows reply counts and view link;
- reply window loads thread list and messages;
- empty state works;
- send button rejects empty body;
- sending identity is read-only and matches thread context;
- failed send state is visible.

Run:

```bash
pnpm --filter @repo/web-console typecheck
pnpm typecheck
pnpm build
```

Use repo-native equivalents.

## Required response

Report files changed, routes/components added, tests added, and verification results.

## Stop point

Stop after dashboard/reply-window UI. Do not implement final cleanup beyond what is necessary for this step.
