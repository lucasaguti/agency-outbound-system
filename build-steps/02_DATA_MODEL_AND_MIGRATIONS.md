# Phase 3 Build Step 02 — Data Model and Migrations

## Code changes expected?

Yes.

## Purpose

Add the Phase 3 launch/readiness/lane-input data model on top of the existing Phase 1/Phase 2 schema.

## Prerequisites

- Step 00 complete
- Step 01 baseline verification passed
- Phase 2 campaign substrate schema exists

## Supporting reference

Use:
- `reference/DOMAIN_SCHEMA_CONTRACT.md`

## Required implementation

Make actual repo code changes using the repo's ORM and migration conventions.

### Add or confirm enums

Add these if they do not already exist:
- `LaunchReadinessGroupKey`
- `LaunchReadinessStatus`
- `CampaignLaunchRecordStatus`

Do not remove or narrow existing `CampaignStatus` or `CampaignLaneMode` if already present.

### Extend Campaign

Add nullable launch/readiness fields:
- `lastReadinessSnapshotId`
- `latestLaunchRecordId`
- `launchedAt`
- `activatedAt`
- `pausedAt`
- `completedAt`

Use nullable fields to avoid breaking existing Phase 2 campaigns.

### Add models/tables

Add:
- `CampaignCsvUpload`
- `CampaignCandidateDiscoveryConfig`
- `ProviderCapabilityState` or a safe extension of existing provider capability/config model
- `CampaignReadinessSnapshot`
- `CampaignReadinessCheck`
- `CampaignLaunchRecord`
- `LaunchRecordEvent`

### Relationships and indexes

Add safe foreign keys/relations where supported:
- campaign to CSV uploads
- campaign to discovery config
- campaign to readiness snapshots
- readiness snapshot to readiness checks
- campaign to launch records
- launch record to launch events
- launch record to user
- CSV upload to uploaded user

Add indexes for common access patterns:
- by campaign id
- by computed/created/uploaded timestamp
- by latest launch/readiness references where appropriate

### Migration safety rules

- Preserve all Phase 1 auth/session tables.
- Preserve all Phase 2 substrate models and data.
- Use additive migrations.
- Do not drop or rename existing columns unless absolutely required and justified.
- Do not seed candidate/pool/dispatch runtime data.

## Verification

Run repo-native migration generation and checks.

Minimum expected verification:
- ORM schema format/validate command if available
- migration generated or applied against local dev DB according to repo conventions
- typecheck
- tests/build if feasible

## Stop point

Stop after data model and migration implementation.

Do not implement validation schemas, services, APIs, or UI yet.

## Final response requirements

Final response must include:
- files changed
- migration name/path
- models/enums added or extended
- verification commands run and results
- blockers/deviations
