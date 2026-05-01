# Validation and Completeness Rules — Phase 2

## Campaign validation

A campaign draft requires:

- `name`
- `laneMode`
- `createdByUserId` from authenticated admin context

A campaign can become substrate-complete only when all are present/valid:

- playbook
- offer
- sequence preset
- resolved sequence
- at least one active template assignment
- geographic coverage
- active verified sending identity
- dispatch schedule
- lane mode

## Campaign status rules

Supported active Phase 2 status behavior:

- Incomplete substrate => `DRAFT`
- Complete substrate => `READY`

Future enum values may exist but are not active Phase 2 actions:

- `LAUNCHED`
- `ACTIVE`
- `PAUSED`
- `COMPLETED`
- `FAILED`

No UI/API should let the admin launch, pause, or unpause.

## Dispatch schedule validation

Required for completeness:

- timezone
- at least one dispatch day
- `dailyDispatchTarget > 0`

Optional:

- sendWindowStart as `HH:mm`
- sendWindowEnd as `HH:mm`

Derived fields:

```ts
activeDispatchDaysCount = unique(dispatchDays).length;
weeklyRequiredCandidates = dailyDispatchTarget * activeDispatchDaysCount;
targetPoolSize = Math.round(weeklyRequiredCandidates * 1.2);
```

## Geography validation

### `NO_PREFERENCE`

Rules:

- Satisfies geography completeness.
- Must not have targeted rules.
- Must not affect behavior.
- UI should hide/disable targeted rule builder.

Required helper text:

> Geography will not affect campaign behavior.

### `TARGETED`

Rules:

- Allows targeted rules.
- At least one rule is recommended.
- Each rule should contain at least one of:
  - countryCode
  - region
  - city
  - postalPrefix

Phase 2 stores/displays targeted rules only. No candidate or dispatch filtering is implemented.

## Sending identity validation

Completeness rule:

A campaign selected identity satisfies completeness only if:

```ts
identity.status === 'ACTIVE' && identity.isVerified === true
```

Invalid for completeness:

- `DRAFT`
- `DISABLED`
- `INVALID`
- not verified
- missing identity

No SendGrid calls in Phase 2.

## Sequence validation

When resolving a campaign sequence:

- campaign must exist
- sequence preset must exist and be active
- sequence preset must have at least one active step
- resolved sequence must be attached to campaign
- campaign `sequencePresetId` and `sequenceId` must be consistent

## Template validation

Required fields:

- name
- channel = `EMAIL`
- subjectTemplate
- bodyTemplate

Completeness rule:

- At least one active template assignment is required.

Template assignments:

- template must exist
- template should be active to satisfy completeness
- sequenceStepId, if provided, must belong to the campaign's resolved sequence

## Snapshot missing item keys

Recommended keys:

```ts
type MissingItemKey =
  | 'campaignName'
  | 'laneMode'
  | 'playbook'
  | 'offer'
  | 'sequencePreset'
  | 'sequenceResolved'
  | 'templateAssignment'
  | 'geographicCoverage'
  | 'sendingIdentity'
  | 'dispatchSchedule';
```

## Completeness is not launch readiness

Use this language in code comments and UI as needed:

> Substrate completeness means all Phase 2 campaign setup components are present. It does not mean the campaign can launch, dispatch, test candidates, or process replies yet.
