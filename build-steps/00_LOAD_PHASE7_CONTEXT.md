# AgencyOS v2 Phase 7 — Optional Test System, Replies, Telegram, Reply Window

This file is part of an additive coding-agent handoff pack. Phase 7 assumes Phases 1–6 are already implemented and verified.

Core Phase 7 rule: add optional B/DUAL candidate tests, reply detection/persistence, Telegram reply notifications, reply counts, and a per-campaign reply window. Do not implement candidate-test promotion, auto-replies, global inbox, reply classification automation, deliverability analytics, or multi-user inbox roles.


# 00 — Load Phase 7 Context

## Expected code changes

No.

## Purpose

Load Phase 7 as the active governing context for the next implementation run. This file is not an implementation step and must not modify the repo.

## Required context to load

Phase 7 adds four operational surfaces:

1. Optional lane-B candidate tests for campaigns whose lane mode is `B` or `DUAL`.
2. Inbound reply detection and linkage back to campaign-originated outbound messages.
3. Telegram reply notifications for detected inbound replies.
4. Dashboard reply counts and a per-campaign reply window with outbound reply sending.

## Hard scope boundaries

Recognize and preserve these exclusions:

- Do not promote candidate test results into the production candidate pool.
- Do not implement auto-replies, auto-drafts, reply classification, or intent tagging.
- Do not implement a global cross-campaign inbox beyond dashboard counts and links.
- Do not implement multi-user inbox roles, reply assignments, or SLA tracking.
- Do not implement deliverability analytics or bounce intelligence.
- Do not implement Telegram action buttons.
- Do not change Phases 1–6 behavior unless needed to integrate Phase 7 cleanly.

## Required response

Report:

- `System prompt loaded`.
- Key Phase 7 scope constraints recognized.
- Confirmation that no code changes were made.
- Confirmation that the next executable step is `01_VERIFY_PHASE1_PHASE2_PHASE3_PHASE4_PHASE5_PHASE6_BASELINE.md`.

## Stop point

Stop after context loading. Do not inspect broadly unless required by your coding environment, and do not implement anything.
