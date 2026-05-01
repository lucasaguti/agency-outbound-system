# Phase 4 Build Step 03 — Candidate Validation, Normalization, and Dedupe Rules

## Code changes expected?

Yes.

## Purpose

Add reusable candidate shape validation, normalization DTOs, dedupe fingerprint logic, and lane/pool validation primitives before implementing lane services.

## Prerequisites

- Step 02 data model/migration complete and verified

## Supporting reference

Use:
- `reference/DOMAIN_SCHEMA_CONTRACT.md`
- `reference/PIPELINE_SERVICE_CONTRACTS.md`

## Required implementation

Use the repo's existing validation approach if present.

### Candidate DTO/schema

Define a normalized candidate input shape used before pool insertion.

It must support:
- organization name
- organization domain
- organization website
- organization geography
- full name
- role/title
- work email
- LinkedIn/profile URL
- confidence score
- quality metadata
- provenance
- lane source
- source run id
- normalization run id

### Candidate insertion validation

Before insertion, a normalized candidate must:
- include sufficient organization + individual fields
- have a computable dedupe fingerprint
- have provenance metadata
- have lane/source run references

If these fail, candidate should be rejected or suppressed with an explanatory decision, not silently inserted.

### Dedupe fingerprint utility

Implement deterministic fingerprint generation with this priority:

1. `workEmail`
2. `organizationDomain + "|" + fullNameNormalized`
3. `organizationDomain + "|" + roleTitle`

Normalize inputs consistently:
- lower-case emails/domains
- trim whitespace
- normalize empty strings to null/undefined

### Lane validation primitives

Add validation helpers for:

Lane A:
- campaign is `LAUNCHED`
- CSV upload metadata exists
- upload parse status is acceptable if parse status exists

Lane B:
- campaign is `LAUNCHED`
- discovery config exists
- OpenAI provider configured
- OpenAI web search enabled

DUAL:
- both A and B validations pass

### Candidate run status helpers

Add status transition helpers for:
- `QUEUED`
- `RUNNING`
- `SUCCEEDED`
- `FAILED`
- `PARTIAL`

Keep them simple and repo-consistent.

## Out-of-scope guardrails

Do not implement:
- lane execution services
- API routes
- UI
- actual OpenAI calls
- candidate pool insertion orchestration

## Verification

Run:
- typecheck
- unit tests for fingerprint generation if test pattern exists
- unit tests for candidate validation if feasible

## Stop point

Stop after validation/utilities are implemented.

## Final response requirements

Final response must include:
- files changed
- validation/utilities added
- fingerprint behavior confirmed
- verification commands run and results
- blockers/deviations
