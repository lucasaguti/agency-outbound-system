# Phase 3 Domain Schema Contract

## Existing Phase 2 models assumed

Do not recreate or break these models if they already exist:
- User
- Provider config state / provider placeholders
- Playbook
- Offer
- SequencePreset
- SequencePresetStep
- Sequence
- SequenceStep
- Template
- GeographicCoverage
- GeographicCoverageRule
- SendingIdentity
- Campaign
- CampaignDispatchSchedule
- CampaignTemplateAssignment
- CampaignSubstrateSnapshot

## Existing enums assumed

Phase 2 should already have:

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
```

If these already exist, extend only as needed and avoid destructive changes.

## New Phase 3 enums

Prefer real enums where the repo/ORM supports them. If a field must remain string for compatibility, create typed constants and validation types.

```ts
enum LaunchReadinessGroupKey {
  ACCESS_AUTH_READY
  CAMPAIGN_SUBSTRATE_READY
  LANE_INPUT_READY
  SENDING_IDENTITY_READY
  LAUNCH_AUTHORITY_READY
}

enum LaunchReadinessStatus {
  READY
  BLOCKED
  NEEDS_REVIEW
}

enum CampaignLaunchRecordStatus {
  REQUESTED
  ACCEPTED
  REJECTED
  CANCELED
}
```

## Campaign additions

Add nullable fields to the existing `Campaign` model/table:

```ts
lastReadinessSnapshotId?: string
latestLaunchRecordId?: string
launchedAt?: datetime
activatedAt?: datetime
pausedAt?: datetime
completedAt?: datetime
```

Rules:
- `READY` is allowed when all readiness groups pass.
- `LAUNCHED` is allowed only after an accepted launch record.
- Do not set `ACTIVE` in Phase 3.

## CampaignCsvUpload

Stores upload metadata only. Do not normalize CSV rows or populate candidates.

```ts
CampaignCsvUpload {
  id: string
  campaignId: string
  storageKey: string
  originalFilename: string
  uploadedAt: datetime
  uploadedByUserId: string
  rowCount?: number
  parseStatus?: string
  parseNotes?: string
}
```

## CampaignCandidateDiscoveryConfig

Stores lane B input contract only. Do not execute web identification.

```ts
CampaignCandidateDiscoveryConfig {
  id: string
  campaignId: string
  industryKeywords?: string
  roleKeywords?: string
  companySizeMin?: number
  companySizeMax?: number
  websiteSignals?: string
  geographyModeSnapshot: string
  discoveryNotes?: string
  createdAt: datetime
  updatedAt: datetime
}
```

## ProviderCapabilityState

If the repo already has `ProviderConfigState`, either extend it safely or create `ProviderCapabilityState` as an additive capability table.

```ts
ProviderCapabilityState {
  id: string
  providerKey: string // SENDGRID, OPENAI, TELEGRAM
  isConfigured: boolean
  isEnabled: boolean
  webSearchEnabled?: boolean // relevant for OPENAI
  checkedAt?: datetime
  notes?: string
  updatedAt: datetime
}
```

Rule:
- For lane B or DUAL launch authority readiness, OpenAI web search capability should block launch when not enabled/configured if the implementation can determine it.

## CampaignReadinessSnapshot

```ts
CampaignReadinessSnapshot {
  id: string
  campaignId: string
  computedAt: datetime

  accessAuthReadyStatus: LaunchReadinessStatus
  campaignSubstrateReadyStatus: LaunchReadinessStatus
  laneInputReadyStatus: LaunchReadinessStatus
  sendingIdentityReadyStatus: LaunchReadinessStatus
  launchAuthorityReadyStatus: LaunchReadinessStatus

  overallReady: boolean

  summaryJson?: json
  detailsJson?: json
}
```

## CampaignReadinessCheck

```ts
CampaignReadinessCheck {
  id: string
  readinessSnapshotId: string
  groupKey: LaunchReadinessGroupKey
  checkKey: string
  status: LaunchReadinessStatus
  message: string
  detailsJson?: json
  orderIndex: number
}
```

## CampaignLaunchRecord

```ts
CampaignLaunchRecord {
  id: string
  campaignId: string
  launchedByUserId: string
  readinessSnapshotId: string

  laneModeSnapshot: CampaignLaneMode
  playbookIdSnapshot: string
  offerIdSnapshot: string
  sequencePresetIdSnapshot: string
  sequenceIdSnapshot?: string
  geographicCoverageIdSnapshot: string
  sendingIdentityIdSnapshot: string
  dispatchScheduleIdSnapshot: string

  status: CampaignLaunchRecordStatus
  requestAcceptedAt?: datetime
  requestRejectedAt?: datetime
  rejectionReason?: string

  createdAt: datetime
}
```

Rules:
- accepted record requires readiness snapshot `overallReady = true`
- accepted record sets campaign `status = LAUNCHED`
- accepted record sets `campaign.launchedAt`
- accepted record sets `campaign.latestLaunchRecordId`
- do not create candidate jobs or dispatch jobs

## LaunchRecordEvent

```ts
LaunchRecordEvent {
  id: string
  campaignLaunchRecordId: string
  eventType: string // REQUESTED, ACCEPTED, REJECTED
  createdAt: datetime
  detailsJson?: json
}
```

Recommended indexes:
- by campaign id on campaign-owned tables
- by readiness snapshot id on checks
- by launch record id on events
- by computed/created/uploaded timestamps
