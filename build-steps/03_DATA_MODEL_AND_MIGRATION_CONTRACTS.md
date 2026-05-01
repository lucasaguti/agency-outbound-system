# Data Model and Migration Contracts — Phase 2

Adapt this to the repository's ORM and database conventions. The shape below is intentionally Prisma-like but should be translated into the existing stack.

## Enums

```ts
enum CampaignStatus {
  DRAFT
  READY
  LAUNCHED
  ACTIVE
  PAUSED
  COMPLETED
  FAILED
}

enum CampaignLaneMode {
  A
  B
  DUAL
}

enum GeographyMode {
  NO_PREFERENCE
  TARGETED
}

enum SendingIdentityStatus {
  DRAFT
  ACTIVE
  DISABLED
  INVALID
}

enum TemplateChannel {
  EMAIL
}

enum SubstrateCompletenessStatus {
  COMPLETE
  INCOMPLETE
}
```

## Models

### Playbook

```ts
type Playbook = {
  id: string;
  name: string;
  description?: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};
```

Rules:

- `name` required.
- `isActive` defaults to true.
- Used by campaigns through `playbookId`.

### Offer

```ts
type Offer = {
  id: string;
  name: string;
  description?: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};
```

Rules:

- `name` required.
- `isActive` defaults to true.
- Used by campaigns through `offerId`.

### SequencePreset

```ts
type SequencePreset = {
  id: string;
  name: string;
  description?: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};
```

### SequencePresetStep

```ts
type SequencePresetStep = {
  id: string;
  sequencePresetId: string;
  stepNumber: number;
  name?: string | null;
  waitDaysAfterPrevious: number;
  templateRecommendationNotes?: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};
```

Rules:

- `sequencePresetId` required.
- `stepNumber` must be positive and unique per preset.
- `waitDaysAfterPrevious` must be >= 0.
- At least one active step is required for a preset to resolve into a completeness-satisfying sequence.

### Sequence

```ts
type Sequence = {
  id: string;
  campaignId: string;
  sourceSequencePresetId: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
};
```

Rules:

- Campaign-owned resolved object.
- Created from selected `SequencePreset`.
- Prefer one current sequence per campaign in Phase 2.

### SequenceStep

```ts
type SequenceStep = {
  id: string;
  sequenceId: string;
  stepNumber: number;
  name?: string | null;
  templateId?: string | null;
  waitDaysAfterPrevious: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};
```

Rules:

- Copied from active preset steps during resolution.
- `templateId` optional in schema; template completeness is evaluated through `CampaignTemplateAssignment` and/or step mapping.
- `stepNumber` unique per sequence.

### Template

```ts
type Template = {
  id: string;
  name: string;
  channel: 'EMAIL';
  subjectTemplate: string;
  bodyTemplate: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};
```

Rules:

- Phase 2 supports only `EMAIL`.
- `subjectTemplate` and `bodyTemplate` required.
- No sending/rendering execution in Phase 2.

### GeographicCoverage

```ts
type GeographicCoverage = {
  id: string;
  name: string;
  mode: 'NO_PREFERENCE' | 'TARGETED';
  description?: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};
```

Rules:

- `NO_PREFERENCE` is a valid, complete geography selection.
- If `NO_PREFERENCE`, geography must not affect behavior.
- If `NO_PREFERENCE`, do not allow targeted rules.

### GeographicCoverageRule

```ts
type GeographicCoverageRule = {
  id: string;
  geographicCoverageId: string;
  countryCode?: string | null;
  region?: string | null;
  city?: string | null;
  postalPrefix?: string | null;
  orderIndex: number;
};
```

Rules:

- Relevant only when parent mode is `TARGETED`.
- At least one of `countryCode`, `region`, `city`, or `postalPrefix` should be present for a useful targeted rule.
- `orderIndex` preserves display/evaluation order for future runtime.

### SendingIdentity

```ts
type SendingIdentity = {
  id: string;
  label: string;
  fromName: string;
  fromEmail: string;
  replyToEmail?: string | null;
  provider: 'SENDGRID';
  status: 'DRAFT' | 'ACTIVE' | 'DISABLED' | 'INVALID';
  isDefault: boolean;
  isVerified: boolean;
  verificationNotes?: string | null;
  createdAt: Date;
  updatedAt: Date;
};
```

Rules:

- Multiple identities are allowed.
- A campaign must select one sending identity to be substrate-complete.
- Only an `ACTIVE` and verified identity should satisfy completeness.
- Exactly one default active identity is recommended. Enforce this if simple; otherwise make default behavior deterministic.
- No live SendGrid verification or sending is required in Phase 2.

### Campaign

```ts
type Campaign = {
  id: string;
  name: string;
  status: 'DRAFT' | 'READY' | 'LAUNCHED' | 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'FAILED';
  laneMode: 'A' | 'B' | 'DUAL';

  playbookId?: string | null;
  offerId?: string | null;
  sequencePresetId?: string | null;
  sequenceId?: string | null;
  geographicCoverageId?: string | null;
  sendingIdentityId?: string | null;
  dispatchScheduleId?: string | null;

  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
};
```

Recommended schema note:

- The original conceptual schema marks many campaign component ids as required. For better draft editing, persist them as nullable and let `CampaignSubstrateSnapshot` determine completeness.
- Enforce requiredness at `READY`, not at initial `DRAFT` creation.

Rules:

- `name` required.
- `laneMode` required.
- `createdByUserId` required.
- Campaigns are created as `DRAFT`.
- `READY` is allowed only when substrate is complete.
- Do not expose actions that transition to `LAUNCHED`, `ACTIVE`, or `PAUSED` in Phase 2.

### CampaignDispatchSchedule

```ts
type CampaignDispatchSchedule = {
  id: string;
  campaignId: string;
  timezone: string;
  dispatchDaysJson: string[]; // or JSON field containing ['MON','TUE','WED','THU','FRI']
  dailyDispatchTarget: number;
  sendWindowStart?: string | null; // HH:mm
  sendWindowEnd?: string | null;   // HH:mm
  activeDispatchDaysCount: number;
  weeklyRequiredCandidates: number;
  targetPoolSize: number;
  createdAt: Date;
  updatedAt: Date;
};
```

Derived rules:

```ts
activeDispatchDaysCount = unique(dispatchDays).length;
weeklyRequiredCandidates = dailyDispatchTarget * activeDispatchDaysCount;
targetPoolSize = Math.round(weeklyRequiredCandidates * 1.2);
```

Rules:

- `dailyDispatchTarget > 0`.
- At least one dispatch day.
- `sendWindowStart`/`sendWindowEnd` are stored only; no runtime enforcement yet.
- No dispatch jobs are generated.

### CampaignTemplateAssignment

```ts
type CampaignTemplateAssignment = {
  id: string;
  campaignId: string;
  templateId: string;
  sequenceStepId?: string | null;
  orderIndex: number;
  createdAt: Date;
};
```

Rules:

- At least one assignment is required for substrate completeness.
- Prefer assignment to a `SequenceStep` where UI supports it.
- Campaign-level assignment without `sequenceStepId` is acceptable as a Phase 2 interim rule.

### CampaignSubstrateSnapshot

```ts
type CampaignSubstrateSnapshot = {
  id: string;
  campaignId: string;

  playbookPresent: boolean;
  offerPresent: boolean;
  sequencePresetPresent: boolean;
  sequenceResolved: boolean;
  templatesPresent: boolean;
  geographicCoveragePresent: boolean;
  sendingIdentityPresent: boolean;
  dispatchSchedulePresent: boolean;
  laneModePresent: boolean;

  completenessStatus: 'COMPLETE' | 'INCOMPLETE';
  computedAt: Date;
  detailsJson?: Record<string, unknown> | null;
};
```

Rules:

- One latest snapshot per campaign is sufficient for Phase 2. Historical snapshots are optional.
- `detailsJson` should include missing item keys and user-facing next-action text.
- Snapshot completeness is substrate readiness, not launch readiness.

## Relationship summary

```txt
User 1--many Campaign
Playbook 1--many Campaign
Offer 1--many Campaign
SequencePreset 1--many SequencePresetStep
SequencePreset 1--many Campaign
Campaign 1--1 Sequence
Sequence 1--many SequenceStep
Template 1--many CampaignTemplateAssignment
GeographicCoverage 1--many GeographicCoverageRule
GeographicCoverage 1--many Campaign
SendingIdentity 1--many Campaign
Campaign 1--1 CampaignDispatchSchedule
Campaign 1--many CampaignTemplateAssignment
Campaign 1--many/latest CampaignSubstrateSnapshot
```

## Migration safety checklist

- Preserve Phase 1 auth tables and sessions.
- Make new campaign component ids nullable during draft creation unless the repository has a clean draft wizard alternative.
- Add indexes for foreign keys and dashboard queries.
- Add uniqueness where helpful:
  - sequence preset step number per preset
  - sequence step number per sequence
  - at most one default sending identity, if supported by DB constraints
- Use defaults:
  - `isActive = true`
  - `Campaign.status = DRAFT`
  - `Template.channel = EMAIL`
  - timestamps according to repo conventions
