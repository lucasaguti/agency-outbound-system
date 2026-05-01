# Phase 3 Build Step 03 — Validation and Readiness Rules

## Code changes expected?

Yes.

## Purpose

Add validation contracts and readiness rule primitives for campaign basics, launch components, lane inputs, sending identity, and launch authority.

## Prerequisites

- Step 02 data model/migration complete and verified

## Required implementation

Use the repo's existing validation approach if present.

### Campaign basics validation
- `name` required
- `laneMode` required and one of `A`, `B`, `DUAL`
- `timezone` required
- `dailyDispatchTarget > 0`
- at least one dispatch day selected

### Component validation
- playbook required
- offer required
- sequence preset required
- resolved sequence required
- at least one template assignment required
- geography required
- sending identity required

### Lane input validation
Lane A:
- CSV upload present

Lane B:
- discovery config present
- OpenAI web search capability may be validated here or under launch authority

DUAL:
- CSV upload present
- discovery config present

### Sending identity validation
- identity selected
- identity status is usable/active
- identity verified is true

### Launch validation
- campaign status is launchable (`READY` expected)
- campaign is not already launched
- all required readiness groups pass
- no accepted launch record already exists unless future relaunch behavior is explicitly implemented later

### Rule output shape

Create a reusable internal readiness/check result shape similar to:

```ts
type ReadinessCheckResult = {
  groupKey: LaunchReadinessGroupKey;
  checkKey: string;
  status: LaunchReadinessStatus;
  message: string;
  details?: unknown;
  orderIndex: number;
};
```

## Out-of-scope guardrails

Do not implement:
- candidate parsing/normalization
- candidate tests
- web discovery execution
- launch records
- API routes
- UI

## Verification

Run:
- typecheck
- unit tests for validation helpers if repo has a test framework
- targeted tests for lane A/B/DUAL validation behavior where feasible

## Stop point

Stop after validation/readiness primitives are implemented.

Do not implement services or APIs yet.

## Final response requirements

Final response must include:
- files changed
- validation modules/schemas added
- examples of key rules implemented
- verification commands run and results
- blockers/deviations
