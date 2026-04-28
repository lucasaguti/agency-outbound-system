# Two-Lane Model Routing Governance and Rollout (Step 179)

## Purpose

Define the operational governance posture for domain-routed LLM execution, where model selection is lane-specific and validated through control-plane evidence.

## Two-lane routing model

- **Lane 1 — Assist / research / ingestion**
  - Primary model: `gpt-5.4`
  - Lane identifier: `ASSIST_RESEARCH`
  - Workloads: account/contact assist scoring, evidence-first research enrichment, review-queue candidate shaping
- **Lane 2 — Composition**
  - Primary model: `gpt-5.4-mini`
  - Lane identifier: `COMPOSITION`
  - Workloads: outbound composition generation, structured-output copy shaping, personalization composition with deterministic fallback retention

Routing is by **domain semantics** rather than a single-model-everywhere policy so each workload class can balance quality, latency, and cost against its own risk envelope.

## Why lane routing is domain-based

- Assist/research has higher evidence and quality sensitivity, so it uses a stronger primary model and review-oriented controls.
- Composition has strict throughput/cost pressure and deterministic fallback coverage, so it can use a lower-cost model while preserving safety and delivery continuity.
- This avoids over-provisioning simple composition requests and under-powering assist quality-sensitive work.

## Rollout phases

### Phase 0 — Instrument only

- Routing configuration exists.
- Effective-model telemetry starts collecting.
- Compatibility behavior is preserved.

### Phase 1 — Control-plane split

- Lane-routing contract is explicit in runtime settings.
- Operators can inspect lane model/reasoning/budget settings.
- Kill-switch and mode-policy compatibility remain enforced.

### Phase 2 — Composition rollout

- Composition lane activates `gpt-5.4-mini` as primary.
- Deterministic fallback rate and structured-output validity are actively monitored.

### Phase 3 — Assist rollout

- Assist lane activates `gpt-5.4` as primary.
- Review-required, override, precision, and provenance signals are actively monitored.

## Guardrails and controls

- Existing global controls remain authoritative:
  - mode policy (`live`/`mock`/`disabled`)
  - global kill switch
  - existing runtime budgets/caps and allowlists
- Lane-specific controls extend governance:
  - per-lane enable/disable
  - per-lane kill switch
  - per-lane budget caps
  - per-lane allowlists (client/campaign)
  - production environment lane activation flags

## Operator monitoring checklist

- Which model is effective for each lane right now?
- Are lane fallback rates rising?
- Are assist review-required and override rates drifting upward?
- Are composition structured-output validity and pass rates degrading?
- Are cost/latency trends still within expected lane envelopes?

## Safety features retained

- Deterministic composition fallback remains intact.
- Assist review-required and override workflow remains intact.
- Existing runtime policy and kill-switch semantics remain intact.

## Explicit non-goals

This tranche does **not** solve broader acquisition/scraper hardening. It focuses on routing governance, observability, and rollout safety for existing assist/composition runtime paths.

