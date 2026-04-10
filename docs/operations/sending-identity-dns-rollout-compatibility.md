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
Break-glass activation is permitted when DNS readiness gates are not met, but must remain explicit and auditable:

- Default behavior remains block-by-readiness.
- Admin must provide explicit break-glass reason text.
- UI must present clear warning before confirmation.
- Event timeline and system health must remain available for remediation context.
- Break-glass should be temporary; remediation must follow to clear DNS/auth blockers.

## Operational Triage Pattern
When activation is blocked or DNS reason codes are degraded:

1. Open timeline diagnostics (`/admin/system#runtime-timeline`).
2. Filter/inspect sending identity DNS lifecycle events and evidence refs.
3. Open system health diagnostics (`/admin/system`) and review DNS reason codes.
4. Remediate provider/manual record issues.
5. Re-run verification and confirm `sending_identity.dns_verified` or expected stable state.

## Evidence Expectations
- Event ledger contains normalized DNS lifecycle events.
- System health includes DNS/auth reason codes when degraded.
- Setup wizard/detail expose timeline + health diagnostics links.
- Runtime regression and verifier outputs are attached to rollout evidence.

