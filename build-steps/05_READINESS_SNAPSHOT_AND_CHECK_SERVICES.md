# Phase 3 Build Step 05 — Readiness Snapshot and Check Services

## Code changes expected?

Yes.

## Purpose

Implement Phase 3 readiness computation, detailed checks, snapshot persistence, and campaign READY transition logic.

## Prerequisites

- Step 04 workspace/lane input services complete and verified

## Required implementation

Add or extend:
- `CampaignReadinessService`
- `CampaignReadinessSnapshotService`

### Required readiness groups

Compute all five groups:
1. `ACCESS_AUTH_READY`
2. `CAMPAIGN_SUBSTRATE_READY`
3. `LANE_INPUT_READY`
4. `SENDING_IDENTITY_READY`
5. `LAUNCH_AUTHORITY_READY`

### Group 1 — Access/auth ready
- current user authenticated
- current user has ADMIN role
- current user authorized for campaign action

### Group 2 — Campaign substrate ready
- playbook present
- offer present
- sequence preset present
- sequence resolved
- template assignment present
- geographic coverage present
- dispatch schedule present
- lane mode present

Use existing Phase 2 substrate completeness logic where possible.

### Group 3 — Lane input ready
A:
- CSV upload present

B:
- discovery config present

DUAL:
- CSV upload present
- discovery config present

### Group 4 — Sending identity ready
- selected
- active/usable
- verified

### Group 5 — Launch authority ready
- campaign status launchable
- not already launched
- provider capabilities ready, especially OpenAI web search for B/DUAL if capability state is available
- required groups passed

### Snapshot persistence

Persist:
- `CampaignReadinessSnapshot`
- associated `CampaignReadinessCheck` rows

Update campaign:
- `lastReadinessSnapshotId`
- `status = READY` if all groups pass and campaign is not launched
- `status = DRAFT` if not ready and campaign is not launched

Do not downgrade a `LAUNCHED` campaign to `DRAFT` in Phase 3 without explicit product rule.

### Status semantics

- `READY` means launch may be accepted.
- `LAUNCHED` means launch was accepted and recorded.
- Do not set `ACTIVE`.

## Verification

Run:
- typecheck
- unit/service tests for readiness groups
- tests for A/B/DUAL lane readiness
- tests for READY/DRAFT status transitions

## Stop point

Stop after readiness services are implemented and verified.

## Final response requirements

Final response must include:
- files changed
- readiness services added/extended
- readiness groups/checks implemented
- campaign status transition behavior
- verification commands run and results
- blockers/deviations
