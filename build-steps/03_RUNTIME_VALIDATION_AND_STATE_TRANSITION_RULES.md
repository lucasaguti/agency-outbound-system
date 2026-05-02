# Phase 5 Build Step 03 — Runtime Validation and State Transition Rules

## Code changes expected?

Yes.

## Purpose

Implement reusable validation and state-transition rules for launch, activation, dispatch, send, pause, and unpause.

## Prerequisites

- Step 02 data model/migration complete

## Supporting reference

Use:
- `reference/VALIDATION_AND_STATE_RULES.md`

## Required implementation

Add or update validation modules for:
- launch eligibility
- activation eligibility
- dispatch planning eligibility
- enrollment eligibility
- message composition eligibility
- SendGrid send eligibility
- pause eligibility
- unpause eligibility

Implement state transition helpers or service-level guards for:
- `READY` → `LAUNCHED`
- `LAUNCHED` → `ACTIVE`
- `ACTIVE` → `PAUSED`
- `PAUSED` → `ACTIVE`
- dispatch job status progression
- composition status progression
- background job status progression
- enrollment progression/completion

## Required behavior

Activation can succeed only when:
- campaign status is `LAUNCHED`
- accepted launch record exists
- ready candidate count is at least 1
- sending identity is active and verified
- resolved sequence has at least one active step with template
- dispatch schedule is valid

Dispatch send can proceed only when:
- campaign is `ACTIVE`
- enrollment is eligible
- candidate status is `READY`
- message artifact composition succeeded
- sending identity is valid
- SendGrid is configured/enabled

## Out-of-scope guardrails

Do not implement:
- service orchestration
- API routes
- UI
- actual OpenAI calls
- actual SendGrid calls

## Verification

Run:
- unit tests for validators if repo supports them
- typecheck
- build

## Stop point

Stop after validation/state rules are implemented and verified.

## Final response requirements

Final response must include:
- files changed
- validators/rules added
- test/verification commands and results
- blockers/deviations
