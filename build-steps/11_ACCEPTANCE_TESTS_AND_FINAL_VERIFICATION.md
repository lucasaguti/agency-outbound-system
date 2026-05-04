# AgencyOS v2 Phase 7 — Optional Test System, Replies, Telegram, Reply Window

This file is part of an additive coding-agent handoff pack. Phase 7 assumes Phases 1–6 are already implemented and verified.

Core Phase 7 rule: add optional B/DUAL candidate tests, reply detection/persistence, Telegram reply notifications, reply counts, and a per-campaign reply window. Do not implement candidate-test promotion, auto-replies, global inbox, reply classification automation, deliverability analytics, or multi-user inbox roles.


# 11 — Acceptance Tests and Final Verification

## Expected code changes

Yes, usually tests and small fixes only.

## Purpose

Verify Phase 7 end to end without expanding scope.

## Acceptance checklist

### Candidate tests

- Lane A campaigns cannot run candidate tests.
- Lane B campaigns can run candidate tests when OpenAI is configured and web search enabled.
- DUAL campaigns can run candidate tests for the lane-B side only.
- Live preview is hard-capped at 5 candidates.
- Candidate test results persist only in test tables.
- Candidate tests do not create `OutboundCandidate` records or update production pool summaries.
- Candidate test UI appears only for B/DUAL and clearly labels results as preview-only.

### Reply detection and persistence

- Inbound provider event creates `InboundReplyDetectionEvent`.
- Matched inbound event creates/finds `ReplyThread` and creates inbound `ReplyMessage`.
- Unmatched inbound event is preserved as `UNMATCHED` and does not crash ingestion.
- Campaign reply summary updates counts and last reply timestamp.
- Dashboard shows reply counts and links to per-campaign reply window.

### Telegram

- Inbound linked reply creates Telegram notification record when integration is enabled.
- Telegram notification sends when provider succeeds.
- Telegram failure marks notification failed but does not block reply persistence.
- Disabled/missing Telegram integration is skipped or no-op according to repo convention.

### Outbound replies

- Reply window loads campaign threads and messages.
- Admin can send an outbound reply with non-empty body.
- Outbound reply uses the same sending identity as the originating campaign/thread.
- Reply dispatch attempt records provider response and provider message id when available.
- Failed SendGrid reply attempt marks the reply failed without deleting thread state.

### Scope safety

Confirm Phase 7 did not implement:

- candidate-test promotion;
- auto-replies or auto-drafts;
- global inbox;
- reply classification/intent tagging/SLA;
- deliverability analytics;
- multi-user inbox roles;
- Telegram action buttons.

## Verification commands

Run full repo-native verification, such as:

```bash
pnpm typecheck
pnpm test
pnpm build
```

If available, also run:

```bash
pnpm lint
pnpm --filter @repo/api test
pnpm --filter @repo/web-console test
```

Run any existing Phase 1–6 acceptance scripts to ensure no regression.

## Required response

Report:

- tests added/updated;
- all verification commands and results;
- acceptance checklist status;
- any known limitations;
- confirmation that no out-of-scope Phase 7 features were added.

## Stop point

Stop after final verification. Do not start Phase 8 or additional enhancements.
