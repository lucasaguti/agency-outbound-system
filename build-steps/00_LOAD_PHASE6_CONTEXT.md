# AgencyOS v2 Phase 6 — Weekly Replenishment

This file is part of an additive coding-agent handoff pack. Phase 6 assumes Phases 1–5 are already implemented and verified.

Core Phase 6 rule: implement weekly lane-B replenishment for ACTIVE B/DUAL campaigns only. Do not implement replies, Telegram, candidate tests, multi-campaign launch, manual top-up experimentation, or dynamic replenishment tuning.


# 00 — Load Phase 6 Context

## Expected code changes

No code changes.

## Purpose

Load Phase 6 as the governing context for the upcoming weekly replenishment build. This file is a context-loading step only.

## Instructions for coding agent

Read this file and the reference files under `reference/`. Treat them as governing instructions for all later Phase 6 steps.

Do not implement database changes, services, APIs, UI, schedulers, or tests in this step.

## Scope to recognize

Phase 6 implements weekly replenishment for lane-B and DUAL campaigns only.

Required concepts:

- `CampaignReplenishmentProfile`
- `WeeklyReplenishmentEvaluation`
- `WeeklyReplenishmentRun`
- optional or reused background job for `WEEKLY_REPLENISHMENT`
- `CampaignPoolSufficiencySnapshot`
- `CandidateSourceRun.type = WEEKLY_REPLENISHMENT`
- `CandidatePoolPopulationRecord.populationType = WEEKLY_REPLENISHMENT`, if needed

Out-of-scope concepts:

- Lane-A weekly replenishment
- CSV recurring reuse
- candidate tests
- reply ingestion
- Telegram
- multi-campaign launch
- dynamic buffer tuning
- arbitrary manual top-up controls

## Stop point

Stop after confirming context was loaded.

## Required final response

Include:

- `Phase 6 context loaded`
- key constraints recognized
- confirmation that no code changes were made
