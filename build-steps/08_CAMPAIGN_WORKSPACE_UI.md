# Phase 3 Build Step 08 — Campaign Workspace UI

## Code changes expected?

Yes.

## Purpose

Implement the central campaign creation/edit workspace UI for Phase 3.

## Prerequisites

- Step 07 protected API routes complete and verified

## Required implementation

Implement or extend:
- `/app/campaigns/new`
- `/app/campaigns/:id`

Use existing Phase 2 route conventions and active UI architecture.

### Workspace sections

Implement these sections:
1. Campaign basics
2. Required launch components
3. Lane-specific inputs
4. Candidate test placeholder
5. Launch readiness

### Section 1 — Campaign basics
- campaign name
- lane mode A/B/DUAL
- timezone
- dispatch days
- daily dispatch target

### Section 2 — Required launch components
- playbook selector
- offer selector
- sequence preset selector
- sequence preview/resolution state
- template assignment area
- geographic coverage selector
- sending identity summary and link to manage identities

### Section 3 — Lane-specific inputs
- A shows CSV upload metadata/status input
- B shows discovery configuration form and OpenAI web-search capability summary
- DUAL shows both

### Section 4 — Candidate test placeholder

Visible for B and DUAL. Must be disabled or clearly future-labeled.

### Section 5 — Launch readiness

Show:
- five readiness groups
- group status
- reason/next action
- expandable check details

Actions:
- Revalidate readiness
- Launch campaign

Launch button:
- disabled when `overallReady = false`
- enabled only when readiness passes
- opens confirmation modal before submitting launch

Confirmation modal must warn:
- candidate population and dispatch runtime are later phases
- Phase 3 launch records accepted launch intent only

## Out-of-scope guardrails

Do not implement:
- candidate test execution
- dispatch runtime
- pause/unpause runtime
- reply windows
- Telegram execution
- multicampaign launch

## Verification

Run:
- web-console typecheck
- UI tests if available
- build
- manual route smoke where feasible

## Stop point

Stop after workspace UI is implemented and verified.

## Final response requirements

Final response must include:
- files changed
- routes/components added or modified
- how the five sections map to UI
- verification commands run and results
- blockers/deviations
