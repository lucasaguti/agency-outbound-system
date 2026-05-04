# AgencyOS v2 Phase 6 — Weekly Replenishment

This file is part of an additive coding-agent handoff pack. Phase 6 assumes Phases 1–5 are already implemented and verified.

Core Phase 6 rule: implement weekly lane-B replenishment for ACTIVE B/DUAL campaigns only. Do not implement replies, Telegram, candidate tests, multi-campaign launch, manual top-up experimentation, or dynamic replenishment tuning.


# 10 — Acceptance Tests and Final Verification

## Expected code changes

Yes, mostly tests and any fixes required to make the phase pass.

## Purpose

Verify Phase 6 end-to-end behavior without expanding scope.

## Acceptance criteria

### Baseline

- Phase 1 auth still works.
- Phase 2 campaign substrate still works.
- Phase 3 readiness/launch record still works.
- Phase 4 launch-time candidate pipeline still works.
- Phase 5 activation/dispatch/pause runtime still works.

### Data model

- Replenishment models and enums exist.
- Existing source runs support `WEEKLY_REPLENISHMENT`.
- Existing population records distinguish launch vs weekly replenishment if extended.

### Eligibility and pool sufficiency

- ACTIVE B campaign eligible when configured.
- ACTIVE DUAL campaign eligible when configured.
- Lane A ineligible/not applicable.
- PAUSED campaign does not execute replenishment source run.
- Missing OpenAI/web search blocks replenishment.
- Ready candidate count uses only `READY` candidates.
- Target formula and deficit formula are deterministic.

### Scheduler/evaluation

- weekly evaluation occurs once per campaign/profile/week.
- Monday 00:05 campaign-local anchor is used.
- target already met creates skipped/no-op evidence.
- deficit creates queued replenishment run.

### Pipeline

- B replenishment creates `CandidateSourceRun` with `type = WEEKLY_REPLENISHMENT`.
- DUAL replenishment uses lane B only.
- CSV is not reprocessed weekly.
- normalization/dedupe/pool insertion use Phase 4 primitives.
- pool summary/sufficiency updates after insertion.

### APIs

- replenishment APIs are admin-only.
- summary, run history, run detail, and pool sufficiency payloads work.
- optional retry is guarded and only applies to failed runs if implemented.

### UI

- dashboard shows replenishment cards/table columns.
- workspace shows replenishment panel/history.
- lane A, paused, sufficient, deficit, running, failed states are visible.
- no manual top-up, reply, Telegram, or candidate-test execution UI is introduced.

## Verification commands

Run repo-native equivalents of:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Also run any migration checks, API tests, UI tests, or acceptance scripts used in prior phases.

## Do not

- Do not implement out-of-scope features to make tests pass.
- Do not weaken previous phase tests.
- Do not skip failing tests without documenting and fixing root cause.

## Stop point

Stop after final verification.

## Required final response

Include:

- final acceptance status
- files changed
- test/verification commands and results
- known limitations
- explicit confirmation that Phase 6 did not implement replies, Telegram, candidate tests, manual top-ups, or dynamic tuning
