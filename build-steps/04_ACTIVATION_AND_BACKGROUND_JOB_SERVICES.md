# Phase 5 Build Step 04 — Activation and Background Job Services

## Code changes expected?

Yes.

## Purpose

Implement the service layer that queues and runs campaign activation through durable background job records.

## Prerequisites

- Step 03 validation/state rules complete

## Supporting reference

Use:
- `reference/RUNTIME_SERVICE_CONTRACTS.md`
- `reference/VALIDATION_AND_STATE_RULES.md`

## Required implementation

Implement or extend:
- `CampaignLaunchService`
- `CampaignActivationService`
- `BackgroundJobService`
- activation-related dispatch events

## Required behavior

On launch acceptance:
- set campaign to `LAUNCHED`
- create/update launch record status to `ACTIVATION_QUEUED`
- create `CampaignActivationRecord` as `PENDING`
- create `BackgroundJob` of type `CAMPAIGN_ACTIVATION`

Activation execution:
- mark activation job/record running
- validate activation gates
- on success, mark activation record `SUCCEEDED`
- set campaign status to `ACTIVE`
- write `ACTIVATED` event
- refresh runtime summary if service exists or create placeholder seam for later step
- queue/prepare dispatch planning job seam
- on failure, mark activation record `FAILED`, persist reason, write event

If repo lacks a real worker:
- implement durable job records and service seams
- allow explicit service call to execute activation synchronously for tests/admin flows
- do not fake queue success without records

## Out-of-scope guardrails

Do not implement:
- enrollment logic except minimal call seam
- dispatch planning internals
- message composition
- SendGrid sends
- UI

## Verification

Run:
- service unit tests if repo supports them
- typecheck
- build

## Stop point

Stop after activation/job services are implemented and verified.

## Final response requirements

Final response must include:
- files changed
- services added/updated
- activation flow summary
- verification commands and results
- blockers/deviations
