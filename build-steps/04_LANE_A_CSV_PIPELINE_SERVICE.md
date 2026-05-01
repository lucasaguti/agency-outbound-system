# Phase 4 Build Step 04 — Lane A CSV Pipeline Service

## Code changes expected?

Yes.

## Purpose

Implement Lane A launch-time CSV pipeline service up to normalized candidate DTO production and run/audit records.

## Prerequisites

- Step 03 validation, normalization, and dedupe rules complete and verified

## Supporting reference

Use:
- `reference/PIPELINE_SERVICE_CONTRACTS.md`

## Required implementation

Add or extend `LaneANormalizationService` and supporting helpers.

### Required behavior

For a launched campaign with lane mode `A` or `DUAL`:

1. Verify campaign is `LAUNCHED`.
2. Load Phase 3 `CampaignCsvUpload` metadata.
3. Access uploaded CSV content using existing repo storage/file conventions.
4. Create `CandidateSourceRun`:
   - `laneSource = A`
   - `type = LAUNCH`
   - `status = RUNNING`
   - `llmModelUsed = gpt-5.2` where appropriate
5. Parse CSV rows.
6. Create `RawCandidateInput` rows for parsed inputs.
7. Create `CandidateNormalizationRun`:
   - `laneSource = A`
   - `llmModelUsed = gpt-5.2`
8. Normalize rows to the shared normalized candidate DTO shape.
9. Update run counts:
   - raw input count
   - normalized count
   - rejected count
10. Mark source/normalization run `SUCCEEDED`, `FAILED`, or `PARTIAL` as appropriate.

### Provider behavior

Use the repo's existing OpenAI/provider adapter if present.

If the repo has no operational LLM adapter yet, implement a clearly named adapter seam with deterministic local normalization fallback only if needed for tests/dev, and report that limitation. Do not pretend a real LLM call occurred.

### Important guardrails

Do not:
- insert into `OutboundCandidate` yet unless Step 06 services are already available in the repo and this step explicitly composes only within Lane A tests
- implement Lane B
- implement DUAL orchestration
- create dispatch jobs
- send email
- set campaign `ACTIVE`

## Verification

Run:
- typecheck
- tests for parsing and raw input creation if feasible
- tests for source run status updates if feasible

## Stop point

Stop after Lane A service can produce normalized candidate DTOs and associated run records.

## Final response requirements

Final response must include:
- files changed
- Lane A service behavior implemented
- how CSV content is accessed
- whether OpenAI adapter is real or seam/stubbed for dev only
- verification commands run and results
- blockers/deviations
