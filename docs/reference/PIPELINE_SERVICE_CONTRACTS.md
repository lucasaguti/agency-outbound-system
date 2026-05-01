# Phase 4 Pipeline Service Contracts

## Required service seams

Implement or extend services with narrow responsibilities:

- `LaneANormalizationService`
- `LaneBIdentificationService`
- `CandidateNormalizationService`
- `CandidateDedupeService`
- `CandidatePoolPopulationService`
- `CampaignPipelineStatusService`

Avoid a single giant pipeline service.

## LaneANormalizationService

Responsibilities:
- verify campaign is `LAUNCHED`
- load `CampaignCsvUpload`
- parse CSV rows using existing storage/file conventions
- create `CandidateSourceRun` for lane `A`
- create `RawCandidateInput` rows
- call normalization adapter/service with model snapshot `gpt-5.2`
- return normalized candidate DTOs and run metadata

Guardrails:
- no weekly recurrence
- no dispatch job creation
- no SendGrid calls

## LaneBIdentificationService

Responsibilities:
- verify campaign is `LAUNCHED`
- load `CampaignCandidateDiscoveryConfig`
- verify OpenAI provider configured and web search enabled
- create `CandidateSourceRun` for lane `B`
- run web-assisted identification via repo's OpenAI/provider adapter
- model snapshot: `gpt-5.4`
- create `RawCandidateInput` rows from discovery output
- return normalized or normalizable candidate DTOs and run metadata

Guardrails:
- do not build a full crawler subsystem
- no weekly replenishment execution
- no candidate test execution unless later phase asks for it

## CandidateNormalizationService

Responsibilities:
- normalize lane-specific raw inputs to the shared `OutboundCandidate` candidate shape
- create `CandidateNormalizationRun`
- capture quality metadata and provenance
- track normalized/rejected counts

Required normalized fields:
- `organizationNameNormalized`
- optional `organizationDomain`
- optional `organizationWebsite`
- optional `organizationGeography`
- optional `fullNameNormalized`
- optional `roleTitle`
- optional `workEmail`
- optional `linkedInUrl`
- optional `confidenceScore`
- `qualityMetadataJson`
- `provenanceJson`

## CandidateDedupeService

Responsibilities:
- compute deterministic dedupe fingerprints
- run within-run dedupe
- run cross-pool dedupe
- persist `CandidateDedupeDecision` rows

Recommended fingerprint priority:
1. `workEmail`
2. `organizationDomain + "|" + fullNameNormalized`
3. `organizationDomain + "|" + roleTitle`

If no fingerprint can be computed, the candidate is rejected with an explanatory dedupe/validation decision.

Dedupe should be deterministic, simple, and explainable in Phase 4.

## CandidatePoolPopulationService

Responsibilities:
- orchestrate insertion of normalized, deduped candidates
- set candidate status to `READY` when usable
- set `REJECTED` or `SUPPRESSED` when appropriate
- update source run counts
- create/update `CampaignCandidatePoolSummary`
- create `CandidatePoolPopulationRecord`

Do not set campaign `ACTIVE`.

## CampaignPipelineStatusService

Responsibilities:
- assemble pipeline status payloads for API/UI
- expose source runs
- expose normalization runs
- expose pool summary
- expose latest population record
- expose candidate previews
- expose diagnostics links/counts
