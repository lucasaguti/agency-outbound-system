# AgencyOS v2 Phase 7 — Optional Test System, Replies, Telegram, Reply Window

This file is part of an additive coding-agent handoff pack. Phase 7 assumes Phases 1–6 are already implemented and verified.

Core Phase 7 rule: add optional B/DUAL candidate tests, reply detection/persistence, Telegram reply notifications, reply counts, and a per-campaign reply window. Do not implement candidate-test promotion, auto-replies, global inbox, reply classification automation, deliverability analytics, or multi-user inbox roles.


# 01 — Verify Phase 1–6 Baseline

## Expected code changes

Usually no. Only make tiny non-functional fixes if the repo cannot even run verification due to obvious local issues. Do not implement Phase 7 features in this step.

## Purpose

Confirm the app is clean before adding Phase 7. Phase 7 depends on prior auth, campaign substrate, launch, pool population, dispatch/runtime, and replenishment behavior.

## Verify existing prerequisites

Confirm the repo already supports or has equivalents for:

- Admin-only authentication and protected APIs.
- Campaigns, lane mode, sending identity, sequence/template/geography substrate.
- Campaign workspace and dashboard.
- Launch records and readiness snapshots.
- Candidate source runs, normalization runs, outbound candidates, dedupe decisions, and pool summaries.
- Campaign activation, background jobs, enrollments, dispatch jobs, message artifacts, SendGrid attempts, and runtime summary.
- Weekly replenishment profiles/evaluations/runs for ACTIVE B/DUAL campaigns.
- Provider config/capability visibility for SendGrid, OpenAI, Telegram.

## Architecture inspection

Identify and report the repo-native locations for:

- ORM/schema/migrations.
- API route/controller layer.
- Service/application layer.
- Provider integrations for SendGrid, OpenAI, Telegram.
- Campaign workspace UI.
- Dashboard UI.
- Existing test conventions.

## Verification commands

Run repo-native equivalents of:

```bash
pnpm typecheck
pnpm build
pnpm test
```

If tests are split by package, run the closest available API and web-console checks.

## Do not

- Do not add Phase 7 models.
- Do not add candidate-test APIs.
- Do not add reply APIs.
- Do not add Telegram implementation.
- Do not alter dashboard or workspace UI.

## Required response

Report:

- Existing architecture locations.
- Verification commands and results.
- Any baseline failures.
- Whether it is safe to proceed to `02_DATA_MODEL_AND_MIGRATIONS.md`.

## Stop point

Stop after verification. If baseline fails, do not proceed to data model changes.
