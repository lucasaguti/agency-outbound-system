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

