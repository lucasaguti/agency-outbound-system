# Phase 4 Build Step 05 — Lane B Web Identification Service

## Code changes expected?

Yes.

## Purpose

Implement Lane B launch-time web-assisted identification service up to normalized candidate DTO production and run/audit records.

## Prerequisites

- Step 04 Lane A service complete and verified

## Supporting reference

Use:
- `reference/PIPELINE_SERVICE_CONTRACTS.md`

## Required implementation

Add or extend `LaneBIdentificationService` and supporting helpers.

### Required behavior

For a launched campaign with lane mode `B` or `DUAL`:

1. Verify campaign is `LAUNCHED`.
2. Load Phase 3 `CampaignCandidateDiscoveryConfig`.
3. Verify OpenAI provider is configured.
4. Verify OpenAI web search capability is enabled.
5. Create `CandidateSourceRun`:
   - `laneSource = B`
   - `type = LAUNCH`
   - `status = RUNNING`
   - `llmModelUsed = gpt-5.4`
   - `webSearchEnabledSnapshot = true`
6. Run web-assisted candidate identification through the repo's OpenAI/provider adapter.
7. Create `RawCandidateInput` rows from discovery outputs.
8. Create `CandidateNormalizationRun`:
   - `laneSource = B`
   - `llmModelUsed = gpt-5.4`, unless repo has a more specific model snapshot
9. Normalize outputs to the shared normalized candidate DTO shape.
10. Capture provenance including source URLs or search evidence where available.
11. Update run counts and statuses.

### Provider behavior

Do not invent a full crawler.

Use a narrow provider adapter contract for web-assisted identification.

If the repo has no real web-search-capable OpenAI adapter yet, implement the seam and fail closed with a clear provider capability error for production paths. Test/dev fixtures may be used only if clearly named and isolated.

### Important guardrails

Do not:
- implement weekly replenishment
- implement candidate test execution
- implement Lane A changes unless needed to share abstractions safely
- insert into pool except through Step 06 services if already present
- create dispatch jobs
- send email
- set campaign `ACTIVE`

## Verification

Run:
- typecheck
- tests for provider capability validation if feasible
- tests for source run failure when web search disabled if feasible

## Stop point

Stop after Lane B service can produce normalized candidate DTOs and associated run records.

## Final response requirements

Final response must include:
- files changed
- Lane B service behavior implemented
- provider capability/web search handling
- whether OpenAI adapter is real, existing, or seam-only
- verification commands run and results
- blockers/deviations
