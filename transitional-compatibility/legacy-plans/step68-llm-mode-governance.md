# Step 68 Rollout Notes — LLM Mode Governance

## Scope delivered
- Added explicit domain-aware LLM mode governance for `assist` and `composition`.
- Separated wiring-readiness from production-live compliance signals.
- Enforced production mock overrides as explicit, per-domain configuration with reason fields.

## Emergency mock override semantics
- Production mock allowance is controlled per domain:
  - `LLM_PROD_ALLOW_MOCK_ASSIST`
  - `LLM_PROD_ALLOW_MOCK_COMPOSITION`
- When a production override is active and mode is `mock`, an explicit reason is required:
  - `LLM_PROD_ALLOW_MOCK_ASSIST_REASON`
  - `LLM_PROD_ALLOW_MOCK_COMPOSITION_REASON`
- Missing override reason is treated as policy violation.

## Evidence requirements
- Any production override activation must have:
  - reason populated in environment configuration,
  - corresponding operator/admin evidence in event timeline,
  - release note entry that references incident context and mitigation window.

## Non-masquerading rule
- `wiringReady=true` does **not** imply production-live readiness.
- `productionLiveCompliant=true` is only true when policy conditions for live-required posture are satisfied.
- UI text and API payloads must continue surfacing both dimensions to avoid false “go-live” claims.

## Operational posture
- Local/Staging: permissive mode set for rollout and diagnostics.
- Production: live-required by default, with explicit per-domain override for emergencies only.
- Guardrails and preflight checks surface policy/non-compliance as first-class operational signals.

