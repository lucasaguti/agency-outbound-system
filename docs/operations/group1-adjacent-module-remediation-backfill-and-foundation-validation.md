# Group 1 Adjacent Module Remediation, Backfill, and Foundation Validation (Step 137)

## Scope summary

This document records Group 1 remediation for modules that previously assumed non-null `Campaign.clientId` tenancy linkage.

### Remediation status

- ✅ `campaign-economics` tenant read checks now accept nullable campaign client scope.
- ✅ `campaign-sandbox` tenant read checks and contact filters are nullable-client aware.
- ✅ `dedupe` suppression/thread/enrollment/handoff checks no longer require non-null campaign client binding.
- ✅ `ingestion/candidate-outbound-handoff` handoff client ownership falls back to canonical contact client scope when needed.
- ✅ `lead-materialization` canonical and projected queries now handle null campaign client bindings safely.
- ✅ `lead-pool` client-scoped counts/suppression window checks are null-safe for business campaigns.
- ✅ `outbound-composition` access checks and context lookup filters are null-safe.
- ✅ `reports` campaign handoff log read authorization is nullable-client aware.
- ✅ `suppressions` campaign-derived client scope fallback is null-safe.

## Backfill expectations

### Legacy classification default

- Existing legacy campaigns that were historically client-bound should default to `campaignType=AGENCY` during backfill unless an explicit business-owned mapping is known to be correct.

### Manual review path for ambiguous ownership

- If a legacy campaign cannot be confidently mapped to business ownership, mark it as `AGENCY` and route it into manual review for ownership confirmation.
- Manual review should verify account ownership source-of-truth and whether `clientId` should remain bound or be removed.

### Rollout sequencing for stricter constraints

1. Complete nullable-client remediation in adjacent modules (this step).
2. Backfill campaign type and account ownership metadata.
3. Run regression verification and reporting compatibility checks.
4. Only then consider stricter DB constraints tied to campaign/account ownership invariants.

### Compatibility notes for old filters/reports

- Older filters and reports that infer tenant via `campaign.clientId` must treat null `clientId` campaigns as business-owned scope and avoid hard failure.
- Client-scoped reads continue to enforce effective scoped client access when a campaign client binding exists.

## Remaining risk hotspots

- Any future query that assumes `campaign.clientId` is always present must be treated as a regression risk.
- New event payloads should include campaign/account ownership context where client linkage may be absent.
- Cross-surface authorization checks should prefer effective scoped context over direct nullable campaign-client dereferences.

