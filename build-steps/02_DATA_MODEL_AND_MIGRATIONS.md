# Phase 4 Build Step 02 — Data Model and Migrations

## Code changes expected?

Yes.

## Purpose

Add the Phase 4 candidate pipeline, dedupe, pool population, and pool summary data model on top of the existing Phase 1/2/3 schema.

## Prerequisites

- Step 00 complete
- Step 01 baseline verification passed
- Phase 3 launch/readiness schema exists

## Supporting reference

Use:
- `reference/DOMAIN_SCHEMA_CONTRACT.md`

## Required implementation

Make actual repo code changes using the repo's ORM and migration conventions.

### Add enums

Add these if they do not already exist:
- `CandidateSourceLane` with `A`, `B`
- `SourceRunType` with `LAUNCH`, `TEST`, `WEEKLY_REPLENISHMENT`
- `SourceRunStatus` with `QUEUED`, `RUNNING`, `SUCCEEDED`, `FAILED`, `PARTIAL`
- `CandidatePoolStatus` with `PENDING`, `READY`, `REJECTED`, `SUPPRESSED`, `DISPATCHED`, `REPLIED`

Do not make `TEST`, `WEEKLY_REPLENISHMENT`, `DISPATCHED`, or `REPLIED` operational yet.

### Add models/tables

Add:
- `CandidateSourceRun`
- `CandidateNormalizationRun`
- `RawCandidateInput`
- `OutboundCandidate`
- `CandidateDedupeDecision`
- `CandidatePoolPopulationRecord`
- `CampaignCandidatePoolSummary`
- `CampaignPoolTarget`

### Relationships

Add safe foreign keys/relations where supported:
- campaign to source runs
- campaign to normalization runs
- campaign to raw inputs
- campaign to outbound candidates
- campaign to dedupe decisions
- campaign to population records
- campaign to pool summary
- campaign to pool target
- source run to normalization runs
- source run to raw inputs
- source run to dedupe decisions
- source run to outbound candidates
- normalization run to outbound candidates
- population record to launch record
- source run to initiated user if available

### Indexes and uniqueness

Add indexes for:
- `campaignId`
- `candidateSourceRunId`
- `candidateNormalizationRunId`
- `campaignLaunchRecordId`
- source run status
- candidate status
- lane source
- dedupe fingerprint
- created/updated timestamps where useful

Add uniqueness where safe:
- one current `CampaignCandidatePoolSummary` per campaign
- one `CampaignPoolTarget` per campaign unless historical targets are needed
- `OutboundCandidate(campaignId, dedupeFingerprint)` if supported and aligned with repo dedupe policy

### Migration safety rules

- Preserve all Phase 1 auth/session tables.
- Preserve all Phase 2 substrate models/data.
- Preserve all Phase 3 launch/readiness models/data.
- Use additive migrations.
- Do not drop or rename existing columns unless absolutely required and justified.
- Use nullable fields where needed to avoid breaking existing launched campaigns.

## Out-of-scope guardrails

Do not implement:
- services
- API routes
- UI
- actual OpenAI calls
- CSV parsing
- candidate insertion logic

## Verification

Run:
- migration generation/check
- typecheck
- build or schema generation commands required by repo

## Stop point

Stop after data model and migration are implemented and verified.

## Final response requirements

Final response must include:
- files changed
- migration name/path
- enums/models added
- verification commands run and results
- blockers/deviations
