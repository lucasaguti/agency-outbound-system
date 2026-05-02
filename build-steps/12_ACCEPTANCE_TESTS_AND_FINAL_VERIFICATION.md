# Phase 5 Build Step 12 — Acceptance Tests and Final Verification

## Code changes expected?

Yes, primarily tests and small fixes required to satisfy acceptance.

## Purpose

Verify Phase 5 end-to-end behavior without implementing out-of-scope future phases.

## Prerequisites

- Steps 00 through 11 complete

## Required acceptance coverage

Add or update tests/checks for these flows.

### Launch to activation

Verify:
- READY campaign can be launched
- launch record is accepted
- activation is queued/created
- campaign becomes `LAUNCHED`
- activation succeeds only with READY candidates, valid sending identity, valid sequence, valid schedule
- campaign becomes `ACTIVE` after activation success

### Enrollment and planning

Verify:
- READY candidates become enrollments
- one enrollment per candidate/campaign
- planning respects dispatch day/timezone/daily target
- planning creates dispatch jobs only for eligible enrollments
- duplicate pending jobs are prevented

### Composition

Verify:
- dispatch job can be composed
- message artifact is created
- model snapshot is `gpt-5.2`
- job moves to `READY_TO_SEND` on success
- failure marks artifact/job failed

### SendGrid dispatch

Verify with mocked/safe provider:
- READY_TO_SEND job creates SendGrid dispatch attempt
- providerMessageId is captured on success
- job becomes `SENT`
- enrollment advances to next step or completes
- failure is persisted cleanly

### Pause/unpause

Verify:
- ACTIVE campaign can pause
- PAUSED campaign blocks new planning
- PAUSED campaign can unpause
- unpaused campaign resumes planning

### Runtime API/UI

Verify:
- runtime endpoint returns summary
- dashboard shows active/paused/runtime metrics
- workspace shows launch, activation, dispatch health, candidate pool, activity feed
- dispatch jobs view exposes artifacts/attempts/events

### Regression checks

Verify:
- Phase 1 auth still protects app and APIs
- Phase 2 substrate UI still works
- Phase 3 readiness/launch semantics are preserved
- Phase 4 candidate pool/pipeline inspection still works
- no replies/Telegram/weekly replenishment behavior was added

## Verification commands

Run repo-native commands such as:
- package install check if needed
- ORM generation/migration status
- typecheck
- lint
- unit tests
- integration/API tests
- web build
- full build
- Phase 1 acceptance script if available

## Stop point

Stop after all acceptance checks are complete.

## Final response requirements

Final response must include:
- acceptance tests added/updated
- verification commands and results
- final Phase 5 behavior summary
- known limitations
- explicit confirmation that out-of-scope features were not implemented
