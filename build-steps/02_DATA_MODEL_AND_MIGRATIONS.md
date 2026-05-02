# Phase 5 Build Step 02 — Data Model and Migrations

## Code changes expected?

Yes.

## Purpose

Add the Phase 5 launch/activation/dispatch runtime data model on top of existing Phase 1–4 schema.

## Prerequisites

- Step 00 complete
- Step 01 baseline verification passed
- Phase 4 candidate pool schema exists

## Supporting reference

Use:
- `reference/DOMAIN_SCHEMA_CONTRACT.md`

## Required implementation

Make actual repo code changes using the repo's ORM and migration conventions.

### Add or extend enums

Add or safely extend:
- `LaunchRecordStatus`
- `ActivationStatus`
- `BackgroundJobType`
- `BackgroundJobStatus`
- `EnrollmentStatus`
- `DispatchJobStatus`
- `CompositionStatus`

Ensure campaign status already includes:
- `LAUNCHED`
- `ACTIVE`
- `PAUSED`
- `COMPLETED`
- `FAILED`

### Extend CampaignLaunchRecord

Add fields needed for activation:
- `status` using the Phase 5 launch status semantics if feasible
- `activationQueuedAt`
- `activationStartedAt`
- `activationCompletedAt`

Preserve existing Phase 3 launch records.

### Add models/tables

Add:
- `CampaignActivationRecord`
- `BackgroundJob`
- `CampaignEnrollment`
- `DispatchPlanningRun`
- `DispatchJob`
- `MessageArtifact`
- `SendGridDispatchAttempt`
- `DispatchEvent`
- `CampaignRuntimeSummary`

### Relationships

Add safe relations where supported:
- campaign to activation records
- launch record to activation records
- campaign to background jobs
- campaign to enrollments
- enrollment to outbound candidate
- enrollment to sequence
- campaign to planning runs
- planning run to background job
- planning run to dispatch jobs
- dispatch job to enrollment/candidate/sequence step/sending identity
- dispatch job to message artifact
- dispatch job to SendGrid attempts
- event to campaign/job/enrollment/candidate
- campaign to runtime summary

### Indexes and uniqueness

Add indexes for:
- campaign IDs
- launch record IDs
- background job IDs
- candidate IDs
- enrollment IDs
- sequence step IDs
- sending identity IDs
- message artifact IDs
- planning run IDs
- statuses
- scheduled times
- next eligible times
- sent times
- created/updated timestamps

Add uniqueness where safe:
- one enrollment per `(campaignId, outboundCandidateId)`
- one runtime summary per campaign

### Migration safety rules

- Use additive migrations.
- Preserve Phase 1 auth/session tables.
- Preserve Phase 2 substrate data.
- Preserve Phase 3 readiness/launch data.
- Preserve Phase 4 candidate pool data.
- Do not drop or rename existing columns unless absolutely required and justified.
- Use nullable fields for existing records where needed.

## Out-of-scope guardrails

Do not implement:
- runtime services
- API routes
- UI
- OpenAI composition calls
- SendGrid sends
- job workers

## Verification

Run:
- ORM schema generation/check
- migration generation/check
- typecheck
- build or repo-native schema verification commands

## Stop point

Stop after data model and migration are implemented and verified.

## Final response requirements

Final response must include:
- files changed
- migration name/path
- enums/models/fields added
- verification commands and results
- blockers/deviations
