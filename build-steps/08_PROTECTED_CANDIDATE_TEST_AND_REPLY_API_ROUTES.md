# AgencyOS v2 Phase 7 — Optional Test System, Replies, Telegram, Reply Window

This file is part of an additive coding-agent handoff pack. Phase 7 assumes Phases 1–6 are already implemented and verified.

Core Phase 7 rule: add optional B/DUAL candidate tests, reply detection/persistence, Telegram reply notifications, reply counts, and a per-campaign reply window. Do not implement candidate-test promotion, auto-replies, global inbox, reply classification automation, deliverability analytics, or multi-user inbox roles.


# 08 — Protected Candidate Test and Reply API Routes

## Expected code changes

Yes.

## Purpose

Expose Phase 7 services through admin-only APIs.

## Candidate test APIs

Implement routes equivalent to:

### `POST /api/campaigns/:id/candidate-test`

Starts a candidate test for lane `B` or `DUAL`.

Input:

```json
{
  "runType": "LIVE_PREVIEW",
  "maxCandidates": 5
}
```

Behavior:

- admin-only;
- validate lane/test eligibility;
- cap max candidates at 5;
- create and run/queue `CandidateTestRun`;
- return run id/status.

### `GET /api/candidate-test-runs/:id`

Returns:

- run status;
- model used;
- web search enabled snapshot;
- results;
- artifacts.

### `GET /api/campaigns/:id/candidate-test-runs`

Returns paginated test history for the campaign.

## Reply APIs

Implement routes equivalent to:

### `GET /api/campaigns/:id/replies/summary`

Returns `CampaignReplySummary`.

### `GET /api/campaigns/:id/replies/threads`

Returns paginated reply threads for one campaign.

### `GET /api/reply-threads/:id`

Returns:

- thread;
- messages;
- sending identity context;
- campaign/candidate context when available.

### `POST /api/reply-threads/:id/reply`

Input:

```json
{
  "bodyText": "Thanks for the reply — happy to discuss further."
}
```

Behavior:

- admin-only;
- validate body;
- send using thread/campaign sending identity;
- return message/attempt status.

## Provider inbound API

Implement route equivalent to:

### `POST /api/provider/sendgrid/inbound-reply`

Behavior:

- receive inbound provider event;
- validate/authenticate webhook according to repo/provider convention if available;
- create detection event;
- attempt linkage;
- persist inbound reply if matched;
- update reply summary;
- trigger Telegram notification non-blockingly;
- return a safe acknowledgement.

## Security

- All admin APIs require existing auth/session context.
- Provider inbound route should use provider webhook verification or secret guard if available.
- Never expose raw secrets.
- Do not leak raw provider payloads in normal admin list endpoints unless explicitly requested for diagnostics.

## Do not

- Do not add global inbox API beyond per-campaign replies.
- Do not add candidate-test promotion API.
- Do not implement reply classification or auto-draft APIs.

## Verification

Add or update API tests for:

- unauthenticated requests rejected;
- lane A candidate test rejected;
- candidate test max cap enforced;
- inbound reply webhook persists raw event;
- reply thread details returns messages;
- outbound reply sends via correct sending identity;
- Telegram failure does not fail inbound reply route.

Run:

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Required response

Report routes added/changed, files changed, API tests, verification results, and any authentication/webhook assumptions.

## Stop point

Stop after protected APIs. Do not implement UI yet.
