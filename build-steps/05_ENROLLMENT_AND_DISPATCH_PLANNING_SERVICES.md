# Phase 5 Build Step 05 — Enrollment and Dispatch Planning Services

## Code changes expected?

Yes.

## Purpose

Implement candidate enrollment and dispatch planning logic for active campaigns.

## Prerequisites

- Step 04 activation/background job services complete
- Candidate pool summary and outbound candidates exist from Phase 4

## Supporting reference

Use:
- `reference/RUNTIME_SERVICE_CONTRACTS.md`
- `reference/VALIDATION_AND_STATE_RULES.md`

## Required implementation

Implement or extend:
- `CampaignEnrollmentService`
- `DispatchPlanningService`
- planning-related `BackgroundJob` handling
- planning-related `DispatchEvent` creation

## Required enrollment behavior

When activation succeeds:
- enroll READY outbound candidates
- ensure one enrollment per candidate per campaign
- set enrollment status to `ACTIVE`
- set `currentStepNumber` to first active sequence step number or repo-equivalent initial state
- set `nextEligibleAt` based on activation time and first-step semantics

## Required dispatch planning behavior

For an ACTIVE campaign:
- evaluate campaign timezone
- confirm current date is an allowed dispatch day
- apply daily dispatch target as cap
- select eligible enrollments due at or before now
- prevent duplicate pending dispatch jobs for same enrollment and step
- create `DispatchPlanningRun`
- create `DispatchJob` records with status `QUEUED`
- queue `MESSAGE_COMPOSITION` background jobs or service calls
- write `JOB_PLANNED` events

## Scheduling rules

Use:
- campaign dispatch days
- campaign timezone
- daily dispatch target
- optional send window if already present
- sequence step wait days after previous dispatch

If no send window exists, use repo/default business-hours convention and document it.

## Out-of-scope guardrails

Do not implement:
- OpenAI composition internals
- SendGrid sending
- API routes
- UI
- weekly replenishment

## Verification

Run:
- unit tests for enrollment/planning where possible
- typecheck
- build

## Stop point

Stop after enrollment and dispatch planning services are implemented and verified.

## Final response requirements

Final response must include:
- files changed
- enrollment behavior implemented
- planning behavior implemented
- verification commands and results
- blockers/deviations
