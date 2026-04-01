# ADR — Step 38 Dual-lane candidate ingestion, research architecture, and control flow

## Status
Accepted (Step 38)

## Context
The current platform ingestion path is linear and split across account sourcing in [`IngestionService`](../../services/api/src/modules/ingestion/ingestion.service.ts:25) and contact enrichment in [`ContactDiscoveryService`](../../services/api/src/modules/contact-discovery/contact-discovery.service.ts:26). It already has strong trust gates:

- canonicalization and dedupe
- review states
- sendability gating
- explicit event evidence

Step 38 introduces dual-lane origination with a research-first model while preserving exactly one canonical path to sendability/outbound.

## Decision

### 1) Add dual-lane origination, keep single canonical pipeline
- Lane A (primary research assembly):
  - `DISCOVERY` (A1)
  - `SEED_GUIDED` (A2)
- Lane B (deterministic seed ingestion) only produces seed research profiles and enqueues A2 research.

Raw research outputs are hypotheses only and **cannot** hand off directly to outbound dispatcher.

### 2) Keep existing endpoints unchanged (additive-only)
Existing ingestion and contact-discovery endpoints remain intact:
- [`/ingestion/account-runs`](../../services/api/src/modules/ingestion/ingestion.controller.ts:17)
- [`/contact-discovery/runs`](../../services/api/src/modules/contact-discovery/contact-discovery.controller.ts:18)

Step 38 adds research endpoints under ingestion without replacing prior routes.

### 3) Introduce a shared research orchestration domain
New service boundary:
- `CandidateResearchOrchestrationService`

Responsibilities:
- validate campaign context
- create seed profiles
- create research runs (`DISCOVERY` or `SEED_GUIDED`)
- persist hypotheses/evidence/geography assessment
- dispatch into canonicalization gate
- enforce no-direct-dispatch rule

### 4) Domain model additions (additive)
Extend schema near existing ingestion models in [`schema.prisma`](../../packages/db/prisma/schema.prisma:865) with:
- `SeedResearchProfile`
- `ResearchRun`
- `AccountHypothesis`
- `ContactHypothesis`
- `GeographyAssessment`

### 5) Event/evidence model
Continue using [`EventLedgerService.writeNormalizedEvent()`](../../services/api/src/modules/event-ledger/event-ledger.service.ts:10) and add seed/research transitions:
- seed created
- research enqueued
- research started
- research completed
- geography assessed
- hypothesis canonicalization started/completed
- review required
- sendability approved/disqualified

## State model

### Seed profile status
- `CREATED`
- `RESEARCH_PENDING`
- `RESEARCH_ENQUEUED`
- `RESEARCH_COMPLETED`
- `RESEARCH_FAILED`
- `BLOCKED`

### Research run status
- `QUEUED`
- `RUNNING`
- `COMPLETED`
- `REVIEW_REQUIRED`
- `FAILED`
- `DISCARDED`

### Candidate pipeline state (cross-lane)
- `HYPOTHESIS_CREATED`
- `CANONICALIZATION_PENDING`
- `REVIEW_REQUIRED`
- `SENDABLE_APPROVED`
- `DISQUALIFIED`
- `ENROLLED`

## API contract (additive)
Add research orchestration endpoints:
- `POST /ingestion/research/discovery-runs`
- `POST /ingestion/research/seed-profiles`
- `POST /ingestion/research/seed-runs`
- `GET /ingestion/research/runs`
- `GET /ingestion/research/runs/:id`
- `GET /ingestion/research/seed-profiles`
- `GET /ingestion/research/seed-profiles/:id`

Scope remains operator/admin per existing ingestion policy.

## UI plan
Additive operator/admin ingestion surfaces to show:
- discovery run queue
- seed profile queue
- research run detail with evidence bundle and geography assessment
- canonicalization blockers and sendability blockers

UI must explicitly distinguish:
- seed profile
- research hypothesis
- canonical contact
- sendable contact

## Compatibility and migration
- Preserve existing account-run/contact-run flows during Step 38.
- Introduce dual-lane models behind additive endpoints/services.
- Route finalized hypotheses into existing canonicalization/sendability trust gates.
- No bypass path from seed or hypothesis records to outbound.

## Consequences

### Positive
- Supports dual-lane origination without weakening trust model.
- Preserves backward compatibility for existing clients/UI routes.
- Creates clean runway for Step 39–42 execution.

### Trade-off
- Temporary coexistence of legacy linear and new dual-lane origination paths until follow-on steps consolidate UX and operational defaults.

