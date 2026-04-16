# Sending Identity DNS Observability Rollout and Compatibility (Step 94)

## Purpose
Define rollout guidance for DNS observability, health reason-code integration, and activation diagnostics while preserving compatibility for legacy identities.

## Rollout Sequence
1. Deploy event normalization for sending identity DNS lifecycle events.
2. Deploy activation gate observability events (`sending_identity.activation_blocked_dns`, `sending_identity.activation_ready`).
3. Deploy system-operations reason-code integration and health aggregation.
4. Deploy admin UX diagnostics links (timeline + health side-by-side).
5. Run Step 94 regression + verifier scripts and collect evidence.

## Legacy Compatibility: boolean-only auth history
This section explicitly covers legacy boolean-only auth identities during rollout.
Legacy identities may rely on historical `spfStatus`/`dkimStatus`/`dmarcStatus` booleans without complete record-backed DNS check history.

Compatibility rules:
- Keep legacy boolean auth fields authoritative fallback where DNS records/check runs are absent.
- Do not block read/list/detail surfaces for identities missing new DNS evidence artifacts.
- Allow operational continuity while backfilling DNS records/check runs through provisioning + verification flows.
- Prefer record-backed readiness once DNS records/check runs are present.

## Break-glass Guidance
Break-glass activation is permitted when readiness gates are not met, but must remain explicit and auditable:

- Default behavior remains block-by-readiness.
- Admin must provide explicit break-glass reason text.
- UI must present clear warning before confirmation.
- Event timeline and system health must remain available for remediation context.
- Break-glass should be temporary; remediation must follow to clear DNS/auth blockers.

Step 99 provider-policy clarification:

- Break-glass is activation-only.
- Automated outbound and manual reply remain hard-blocked until provider readiness is `VERIFIED` for SendGrid identities.

## DNS-ready vs provider-ready (SendGrid)

Use this distinction during triage:

- **DNS-ready**: internal SPF/DKIM/DMARC checks are green.
- **Provider-ready**: SendGrid authenticated-domain state is `VERIFIED` and recently synced.

An identity can be DNS-ready but still provider-blocked.

## Provision vs manual link

- **Provision** when the authenticated domain does not yet exist in SendGrid for this identity.
- **Manual link** when an authenticated domain already exists in SendGrid and should be attached by external ID.
- Run provider sync after either path to refresh canonical provider status.

## SendGrid provider reason codes

- `sendgrid_identity_unconfigured`
- `sendgrid_identity_auth_pending`
- `sendgrid_identity_auth_failed`
- `sendgrid_identity_sync_stale`
- `sendgrid_identity_activation_blocked`
- `sendgrid_identity_provider_mismatch`

## Operational Triage Pattern
When activation is blocked or sending-identity reason codes are degraded:

1. Open timeline diagnostics (`/admin/system#runtime-timeline`).
2. Filter/inspect sending identity DNS and provider lifecycle events (including `sending_identity.provider_sendgrid_*` and `sending_identity.activation_blocked_provider`).
3. Open system health diagnostics (`/admin/system`) and review both DNS and SendGrid provider reason codes.
4. Remediate provider/manual record issues and/or provider-auth failures.
5. Re-run DNS verification and provider sync; confirm stable readiness state.

## Evidence Expectations
- Event ledger contains normalized DNS lifecycle events.
- System health includes DNS/auth reason codes when degraded.
- Setup wizard/detail expose timeline + health diagnostics links.
- Runtime regression and verifier outputs are attached to rollout evidence.

## Step 102 runtime drift-truth guidance

Use this interpretation model after Steps 100–101 alignment:

- Provider-backed expected DNS rows are canonical immediately after provision/sync reconcile.
- Internal DNS expected rows should reflect provider `expectedDnsRecords` and replace stale placeholder expectations when provider targets are now known.
- Verification runs immediately after reconcile; treat `sending_identity.provider_dns_reconcile_failed` as verify-path evidence, not silent drift.

When diagnostics are degraded, classify into one of these concrete states:

1. **provider not synced**
   - Indicators: stale/missing provider check freshness, unverified provider auth state, missing recent provider lifecycle events.
   - Action: run provider sync/provision or link-existing flow, then re-check provider summary and timeline.

2. **internal reconcile failed**
   - Indicators: reconcile failure event, reconcile verify failure/partial reason codes.
   - Action: inspect reconcile event payload counts/evidence, resolve failing expected row updates, rerun provider operation.

3. **live DNS mismatch**
   - Indicators: provider/internal expected rows look current, but DNS verify outputs still show `record_missing` / `value_mismatch`.
   - Action: apply DNS provider/manual instructions to match reconciled expected values, then rerun verification.

4. **DMARC policy mismatch**
   - Indicators: DMARC mismatch reason includes configured-policy diagnostic (`dmarc_template_mismatch_configured_policy`).
   - Action: align live DMARC `rua` mailbox with configured policy (`DEFAULT_DMARC_RUA_MAILBOX`) or update policy intentionally.

Drift truth rule:

- Treat `sendgrid_provider_dns_drift_detected` as meaningful only when there is real divergence between provider-backed expected rows, internal reconciled rows, and/or live DNS verify output.
- Do not treat stale template defaults or historical placeholder DKIM values as steady-state drift once reconcile has completed.

## Step 105 existing-domain recovery diagnostics and rollout guidance

This section operationalizes Steps 103–104 recovery behavior for existing verified SendGrid domains.

### Diagnostic states and meaning

1. **Duplicate-domain remediation required**
   - Primary signal: `sendgrid_provider_domain_already_exists`
   - Meaning: the requested authenticated domain already exists in SendGrid; this is a known recoverable provider condition, not an opaque platform outage.
   - Expected guidance: use `link-existing` with the provider external ID when auto-link is not applicable.

2. **Duplicate-domain with no match**
   - Signals: duplicate-domain reason + auto-link evidence indicating no match (`autoLinkAttempted=true`, `autoLinkMatched=false`, `autoLinkAmbiguous=false`, fallback reason indicates no match).
   - Meaning: discovery ran (or was expected to run) but no exact `{domain, subdomain}` match was found.
   - Action: obtain provider external ID from SendGrid and run manual `link-existing`.

3. **Duplicate-domain with ambiguous matches**
   - Signals: duplicate-domain reason + auto-link evidence indicating ambiguity (`autoLinkAmbiguous=true`).
   - Meaning: more than one exact-candidate path or equivalent ambiguity was detected; system intentionally does not auto-link.
   - Action: operator/admin selects the correct external ID and runs manual `link-existing`.

4. **Auto-link success**
   - Signals: discovery + auto-link events present, matched=true evidence, provider sync/reconcile/verify continuation after auto-link.
   - Meaning: system safely found a unique exact match and linked it.
   - Action: confirm provider summary, DNS reconcile, and verification outputs are green/stable.

### Rollout policy

- Keep `SENDGRID_AUTO_LINK_EXISTING_ON_DUPLICATE_DOMAIN=false` by default during initial rollout.
- Enable feature flag in controlled environments first; validate event/evidence quality before broader enablement.
- Regardless of flag state, manual `link-existing` remains the mandatory fallback path when recovery is not auto-resolved.

### Non-opaque failure expectation

- Duplicate-domain provider failures must remain actionable:
  - explicit reason code,
  - explicit remediation guidance,
  - explicit auto-link attempt outcome when enabled,
  - preserved provider message and evidence payloads for auditability.

