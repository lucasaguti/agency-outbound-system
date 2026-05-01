# Phase 3 Build Step 04 — Workspace and Lane Input Services

## Code changes expected?

Yes.

## Purpose

Add service-layer support for assembling the campaign workspace payload and storing lane-specific Phase 3 inputs.

## Prerequisites

- Step 03 validation/readiness rules complete and verified

## Required implementation

Follow existing Phase 2 service architecture.

### Add or extend CampaignWorkspaceService

Responsibilities:
- load campaign basics
- load selected substrate components
- load dispatch schedule
- load lane inputs
- load latest readiness snapshot/checks if present
- load latest launch record if present
- include future section metadata
- return a stable workspace payload for UI/API use

### Add or extend CampaignLaneInputService

Responsibilities:
- create/update CSV upload metadata for A/DUAL campaigns
- create/update discovery config for B/DUAL campaigns
- expose lane input presence summary
- validate lane-specific inputs using Step 03 validation rules

Important:
- CSV upload metadata only; no normalization
- discovery config only; no web execution
- candidate test remains a disabled/future section

### Recompute behavior

After lane input or core workspace updates, use one of the repo-consistent approaches:
- recompute readiness immediately if Step 05 can be called safely later, or
- mark/read latest readiness as stale until explicit revalidation

If Step 05 is not yet implemented, do not fake readiness.

## Out-of-scope guardrails

Do not implement:
- launch record acceptance
- protected API routes
- UI
- candidate source runs

## Verification

Run:
- typecheck
- relevant unit tests if available
- service tests for workspace assembly and lane input persistence if feasible

## Stop point

Stop after workspace and lane input services are implemented.

## Final response requirements

Final response must include:
- files changed
- services added/extended
- how lane A/B/DUAL inputs are represented
- verification commands run and results
- blockers/deviations
