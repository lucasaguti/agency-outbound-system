# AgencyOS v2 Phase 7 — Optional Test System, Replies, Telegram, Reply Window

This file is part of an additive coding-agent handoff pack. Phase 7 assumes Phases 1–6 are already implemented and verified.

Core Phase 7 rule: add optional B/DUAL candidate tests, reply detection/persistence, Telegram reply notifications, reply counts, and a per-campaign reply window. Do not implement candidate-test promotion, auto-replies, global inbox, reply classification automation, deliverability analytics, or multi-user inbox roles.


# 09 — Campaign Workspace Candidate Test UI

## Expected code changes

Yes.

## Purpose

Activate the candidate-test section inside the central campaign workspace.

## UI location

Use the existing campaign workspace route from earlier phases, usually equivalent to:

- `/app/campaigns/:id`

Add or activate a `Candidate Test` panel in the workspace.

## Visibility

- Show only when campaign lane mode is `B` or `DUAL`.
- Hide or show a not-applicable message for lane `A`.

## Panel content

Include:

- explanation: `Preview lane B candidate quality without affecting the production pool.`
- run type selector:
  - `Dry preview`
  - `Live preview`
- max candidates display/input fixed/capped to 5 for live preview;
- OpenAI web search status indicator;
- run button;
- latest run status;
- test history link/list if useful.

## Result states

Support:

- idle;
- running;
- success;
- failed;
- unavailable/blocked.

## Result UI

For each preview candidate show:

- organization;
- role/title;
- full name;
- work email if present;
- geography;
- confidence score;
- provenance preview.

Add explicit labels:

- `Preview only`;
- `Not added to campaign candidate pool`.

## Derived process window

Add an expandable details area showing:

- request payload summary;
- raw discovery artifacts;
- normalized preview artifacts;
- error artifacts if failed.

## UX rules

- Disable duplicate submits while a run is active.
- Show clear validation errors.
- Make it impossible in UI to request more than 5 live preview candidates.
- Do not imply test results are production candidates.
- Do not add candidate approval/promotion controls.

## Do not

- Do not implement candidate-test promotion.
- Do not add global candidate quality governance UI.
- Do not implement lane-A test UI.
- Do not alter production pool preview semantics.

## Verification

Add or update UI/component tests if the repo has them:

- lane A hides or disables candidate test panel;
- B/DUAL shows panel;
- max candidates cap shown/enforced;
- results display preview-only labels;
- failure state displays error artifact/message.

Run:

```bash
pnpm --filter @repo/web-console typecheck
pnpm typecheck
pnpm build
```

Use repo-native equivalents.

## Required response

Report files changed, UI routes/components updated, tests added, and verification results.

## Stop point

Stop after workspace candidate-test UI. Do not implement dashboard reply counts or reply window yet.
