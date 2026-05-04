# AgencyOS v2 Phase 6 — Weekly Replenishment

This file is part of an additive coding-agent handoff pack. Phase 6 assumes Phases 1–5 are already implemented and verified.

Core Phase 6 rule: implement weekly lane-B replenishment for ACTIVE B/DUAL campaigns only. Do not implement replies, Telegram, candidate tests, multi-campaign launch, manual top-up experimentation, or dynamic replenishment tuning.


# 08 — Dashboard Replenishment UI

## Expected code changes

Yes.

## Purpose

Add replenishment-aware campaign operations visibility to the dashboard without introducing out-of-scope manual controls.

## Dashboard additions

Add top-level cards:

- Active campaigns
- B/DUAL campaigns with replenishment enabled
- Campaigns below target pool
- Failed replenishment runs this week

Add campaign table columns or row details:

- lane mode
- ready candidate count
- weekly required candidates
- target pool size
- deficit count
- replenishment status
- next weekly replenishment time
- latest replenishment result

Recommended row actions:

- open campaign
- pause/unpause if Phase 5 supports it
- inspect replenishment history

## UI states

Represent these states clearly:

- `NOT_APPLICABLE`: lane A
- `BLOCKED`: missing discovery config, OpenAI unavailable, web search disabled, invalid substrate
- `SUFFICIENT`: ready pool above target
- `DEFICIT_DETECTED`: pool below target
- `RUNNING`: active weekly replenishment run
- `FAILED`: latest run failed

## Do not

- Do not add arbitrary manual top-up controls.
- Do not add reply counts unless already implemented by later phases; Phase 6 does not implement replies.
- Do not implement candidate tests.
- Do not add Telegram UI.

## UX copy examples

- Lane A: `Weekly replenishment not applicable for lane A.`
- Paused: `Replenishment paused while campaign is paused.`
- Sufficient: `Pool above weekly target.`
- Deficit: `Pool below weekly target; replenishment queued.`
- Blocked: `OpenAI web search must be enabled for lane-B replenishment.`

## Tests

Add UI/component tests or integration checks according to repo convention for:

- dashboard renders replenishment cards
- lane A state is not applicable
- B/DUAL deficit state shows count
- failed run state is visible
- no manual top-up control is present

## Stop point

Stop after dashboard UI and tests/build pass.

## Required final response

Include:

- files changed
- components/routes updated
- UI states implemented
- verification commands/results
