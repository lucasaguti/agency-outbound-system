# Phase 3 Build Step 06 — Launch Record and Audit Services

## Code changes expected?

Yes.

## Purpose

Implement launch request acceptance, launch record persistence, launch audit events, and campaign transition to `LAUNCHED`.

## Prerequisites

- Step 05 readiness snapshot/check services complete and verified

## Required implementation

Add or extend:
- `CampaignLaunchService`
- `CampaignLaunchAuditService`

### Launch request behavior

When launch is requested:

1. Load campaign and current user.
2. Recompute readiness or verify latest readiness using repo-consistent freshness rules.
3. If readiness fails:
   - do not create accepted launch record
   - return blockers/check details to caller
   - optionally persist a rejected launch record/event if the contract/repo pattern supports audit of rejected attempts
4. If readiness passes:
   - create `CampaignLaunchRecord`
   - snapshot campaign substrate fields into launch record
   - set record status to `ACCEPTED`
   - set `requestAcceptedAt`
   - create launch record event(s)
   - set campaign `status = LAUNCHED`
   - set campaign `launchedAt`
   - set campaign `latestLaunchRecordId`

### Prevent duplicate launch

Do not allow a second accepted launch record for a campaign unless explicit relaunch support is added in a future phase.

## Out-of-scope guardrails

Do not implement:
- candidate source runs
- candidate normalization
- pool population
- dispatch jobs
- live SendGrid dispatch
- ACTIVE transition
- pause/unpause

## Verification

Run:
- typecheck
- launch service tests if feasible
- tests for blocked launch
- tests for accepted launch and audit event creation
- tests that no ACTIVE transition occurs

## Stop point

Stop after launch service/audit implementation.

## Final response requirements

Final response must include:
- files changed
- launch service/audit behavior implemented
- launch status semantics confirmed
- verification commands run and results
- blockers/deviations
