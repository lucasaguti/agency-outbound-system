# AgencyOS v2 Phase 6 — Weekly Replenishment

This file is part of an additive coding-agent handoff pack. Phase 6 assumes Phases 1–5 are already implemented and verified.

Core Phase 6 rule: implement weekly lane-B replenishment for ACTIVE B/DUAL campaigns only. Do not implement replies, Telegram, candidate tests, multi-campaign launch, manual top-up experimentation, or dynamic replenishment tuning.


# 09 — Workspace Replenishment UI

## Expected code changes

Yes.

## Purpose

Add a Weekly Replenishment panel and history table to the campaign workspace runtime section.

## Workspace additions

Inside the existing campaign workspace runtime section, add a `Weekly Replenishment` panel.

Panel fields:

- replenishment enabled / disabled
- lane source used for replenishment: `B`
- weekly required candidates
- target pool size
- current READY count
- current deficit
- next scheduled replenishment time
- latest replenishment run result
- skip/failure reason, if present

History table:

- week
- status
- requested
- inserted
- rejected
- suppressed
- skipped/failure reason
- completed time

## Lane-specific UX

### Lane A

Show:

```text
Weekly replenishment not applicable for lane A.
```

Do not show lane-B run controls.

### Lane B

Show normal replenishment panel and history.

### DUAL

Show normal replenishment panel, but explicitly state:

```text
Weekly replenishment uses lane B only. CSV is not reprocessed after launch.
```

### Paused campaigns

Show:

```text
Replenishment paused while campaign is paused.
```

## Optional retry

Only show `Retry failed run` if the API implemented retry and the latest run failed.

Do not show arbitrary manual top-up counts.

## Do not

- Do not implement candidate tests.
- Do not add reply/Telegram sections.
- Do not add manual candidate approval workflows.
- Do not rework the whole workspace IA unless necessary.

## Tests

Add UI/component tests or route-level checks for:

- replenishment panel renders
- lane A not-applicable state
- DUAL lane-B-only copy
- sufficient/deficit/failed states
- history rows
- no arbitrary top-up control

## Stop point

Stop after workspace UI and verification pass.

## Required final response

Include:

- files changed
- panel/components added
- API hooks used
- tests added
- verification commands/results
