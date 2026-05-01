# Service Layer Contracts — Phase 2

Keep services focused on substrate setup. Do not mix in launch orchestration, candidate pipelines, dispatch execution, reply logic, Telegram notifications, or OpenAI execution.

## Shared service requirements

Every service method that mutates data should receive or resolve the Phase 1 admin request context:

```ts
type RequestContext = {
  userId: string;
  role: 'ADMIN';
  sessionId: string;
};
```

Rules:

- Reject unauthenticated calls before service mutation.
- Use repository-native transactions for multi-record updates.
- Validate inputs before writing.
- Return stable data-transfer objects for APIs/UI.

## Catalog services

Implement:

- `PlaybookService`
- `OfferService`
- `SequencePresetService`
- `TemplateService`
- `GeographicCoverageService`
- `SendingIdentityService`

Common responsibilities:

- list
- create
- read detail
- update
- activate/deactivate where applicable
- search/filter where simple

## SequenceResolutionService

Responsibilities:

- resolve selected `SequencePreset` into campaign-owned `Sequence`
- copy active preset steps to `SequenceStep`
- update campaign `sequenceId`
- support re-resolution when selected preset changes

Algorithm:

1. Load campaign.
2. Load active preset and active preset steps ordered by `stepNumber`.
3. If no active steps, return validation error.
4. In a transaction:
   - create or replace campaign-owned sequence
   - copy steps into sequence steps
   - set campaign `sequencePresetId` and `sequenceId`
5. Recompute substrate snapshot.
6. Return resolved sequence with ordered steps.

Idempotency:

- Calling resolve repeatedly for the same campaign/preset should not duplicate current active sequence steps.
- Use delete-and-recreate steps inside a transaction, or version sequences if the repository already has such a pattern.

## GeographicCoverageService

Validation:

- name required
- mode required
- `NO_PREFERENCE` must have no rules
- `TARGETED` can have rules; at least one is recommended for useful targeting
- each targeted rule must contain at least one location field

Behavior:

- `NO_PREFERENCE` satisfies campaign geography completeness.
- It must not influence any other Phase 2 behavior.

## SendingIdentityService

Validation:

- label required
- fromName required
- fromEmail valid email
- replyToEmail optional valid email
- provider must be `SENDGRID`
- status in `DRAFT | ACTIVE | DISABLED | INVALID`
- default handling deterministic

Completeness rule:

- A selected sending identity satisfies substrate completeness only when:
  - `status === ACTIVE`
  - `isVerified === true`

Do not call SendGrid in Phase 2.

## CampaignDispatchScheduleService

Input:

```ts
type CampaignDispatchScheduleInput = {
  timezone: string;
  dispatchDays: Array<'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN'>;
  dailyDispatchTarget: number;
  sendWindowStart?: string | null;
  sendWindowEnd?: string | null;
};
```

Algorithm:

```ts
const uniqueDays = unique(dispatchDays);
const activeDispatchDaysCount = uniqueDays.length;
const weeklyRequiredCandidates = dailyDispatchTarget * activeDispatchDaysCount;
const targetPoolSize = Math.round(weeklyRequiredCandidates * 1.2);
```

No dispatch jobs in Phase 2.

## CampaignTemplateAssignmentService

Responsibilities:

- assign templates to campaign
- optionally map templates to sequence steps
- replace or update assignment set
- recompute snapshot after changes

Validation:

- template exists and is active to satisfy completeness
- sequenceStepId, if present, belongs to the campaign's resolved sequence
- orderIndex stable

Minimum completeness:

- At least one active template assignment.

## CampaignSubstrateSnapshotService

Completeness booleans:

```ts
type CampaignSubstrateBooleans = {
  playbookPresent: boolean;
  offerPresent: boolean;
  sequencePresetPresent: boolean;
  sequenceResolved: boolean;
  templatesPresent: boolean;
  geographicCoveragePresent: boolean;
  sendingIdentityPresent: boolean;
  dispatchSchedulePresent: boolean;
  laneModePresent: boolean;
};
```

Completeness algorithm:

```ts
const complete = Object.values(booleans).every(Boolean);
```

Recommended missing item details:

```ts
type MissingItem = {
  key:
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
  label: string;
  nextAction: string;
};
```

Important: This is not launch readiness.

## CampaignService

Responsibilities:

- create campaign draft
- update campaign basics and selected components
- call schedule/template/sequence services as needed
- recompute snapshot
- set status to `READY` only when complete
- downgrade to `DRAFT` if completeness is lost
- return dashboard/workspace-ready DTOs

Status algorithm:

```ts
if (snapshot.completenessStatus === 'COMPLETE') {
  campaign.status = 'READY';
} else if (campaign.status === 'READY') {
  campaign.status = 'DRAFT';
}
```

Do not implement transitions to:

- `LAUNCHED`
- `ACTIVE`
- `PAUSED`
- `COMPLETED`
- `FAILED`
