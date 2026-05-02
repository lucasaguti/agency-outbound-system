# Phase 5 Build Step 06 — Message Composition Service

## Code changes expected?

Yes.

## Purpose

Implement template-first outbound copy composition and persist `MessageArtifact` records before dispatch.

## Prerequisites

- Step 05 enrollment/planning services complete
- Dispatch jobs can be created

## Supporting reference

Use:
- `reference/RUNTIME_SERVICE_CONTRACTS.md`
- `reference/VALIDATION_AND_STATE_RULES.md`

## Required implementation

Implement or extend:
- `MessageCompositionService`
- composition job handling for `MESSAGE_COMPOSITION`
- message artifact persistence
- dispatch job status progression from `QUEUED`/`COMPOSING` to `READY_TO_SEND` or `FAILED`

## Required behavior

For a dispatch job:
- validate job/campaign/candidate/template eligibility
- mark job `COMPOSING`
- create or update `MessageArtifact`
- compose from:
  - template
  - candidate context
  - playbook
  - offer
  - sequence step
- snapshot `llmModelUsed = gpt-5.2`
- persist subject/text/html output
- mark artifact `SUCCEEDED` and job `READY_TO_SEND` on success
- mark artifact/job `FAILED` with failure reason on failure
- write composition dispatch events

## Provider policy

Use OpenAI/provider abstraction if present.

If the repo has no safe OpenAI composition provider yet:
- implement a deterministic composition fallback for local/test only if consistent with repo conventions
- keep the provider seam explicit
- do not pretend a real OpenAI call occurred

## Out-of-scope guardrails

Do not implement:
- SendGrid dispatch
- reply handling
- Telegram alerts
- UI

## Verification

Run:
- unit tests for composition where possible
- typecheck
- build

## Stop point

Stop after message composition service is implemented and verified.

## Final response requirements

Final response must include:
- files changed
- composition provider/fallback behavior
- artifact fields populated
- verification commands and results
- blockers/deviations
