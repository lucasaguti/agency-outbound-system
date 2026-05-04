# AgencyOS v2 Phase 6 — Weekly Replenishment

This file is part of an additive coding-agent handoff pack. Phase 6 assumes Phases 1–5 are already implemented and verified.

Core Phase 6 rule: implement weekly lane-B replenishment for ACTIVE B/DUAL campaigns only. Do not implement replies, Telegram, candidate tests, multi-campaign launch, manual top-up experimentation, or dynamic replenishment tuning.


# 01 — Verify Phase 1–5 Baseline

## Expected code changes

Usually no. Only make small fixes if the baseline cannot compile or existing migrations/tests are already broken, and report them explicitly.

## Purpose

Confirm the current repo is ready for Phase 6 before adding weekly replenishment. Phase 6 must be additive and must not regress prior auth, substrate, launch, candidate pipeline, or dispatch runtime behavior.

## Prerequisites to verify

Confirm the repo has the Phase 1–5 surfaces needed by Phase 6:

- Auth/admin protection and request context.
- Campaign model with `CampaignStatus` and `CampaignLaneMode`.
- Campaign dispatch schedule with daily target and active dispatch-day count or enough fields to derive it.
- Campaign candidate discovery config for lane B.
- Provider capability/config state with OpenAI configured/enabled and web search support.
- Outbound candidate pool with `CandidatePoolStatus` including `READY`.
- Candidate source run and normalization run models.
- Candidate dedupe and pool insertion services.
- Candidate pool population record/summary.
- Phase 5 runtime status including `ACTIVE` and `PAUSED` campaign behavior.
- Generic background job model, if it exists.

## Commands

Run repo-native equivalents of:

```bash
pnpm typecheck
pnpm build
pnpm test
```

If the repo has scoped commands, also run the API/web-console equivalents.

## Do not

- Do not implement replenishment in this step.
- Do not add migrations in this step.
- Do not refactor unrelated runtime code.
- Do not remove transitional compatibility files unless they are actively breaking the build and clearly unused.

## Stop point

Stop after baseline verification.

## Required final response

Include:

- baseline status
- files changed, if any
- verification commands and results
- any missing prerequisite surfaces that will affect Phase 6
