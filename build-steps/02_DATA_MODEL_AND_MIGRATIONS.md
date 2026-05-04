# AgencyOS v2 Phase 7 — Optional Test System, Replies, Telegram, Reply Window

This file is part of an additive coding-agent handoff pack. Phase 7 assumes Phases 1–6 are already implemented and verified.

Core Phase 7 rule: add optional B/DUAL candidate tests, reply detection/persistence, Telegram reply notifications, reply counts, and a per-campaign reply window. Do not implement candidate-test promotion, auto-replies, global inbox, reply classification automation, deliverability analytics, or multi-user inbox roles.


# 02 — Data Model and Migrations

## Expected code changes

Yes. This is the first Phase 7 code-changing step.

## Purpose

Add the persistent data structures for optional candidate tests, reply detection, reply threads/messages, outbound reply attempts, campaign reply summaries, and Telegram reply notifications.

Preserve all Phase 1–6 tables and behavior.

## Implement enums

Add the following enums or equivalent constants using the repo's existing ORM conventions:

```ts
enum CandidateTestRunType {
  DRY_PREVIEW
  LIVE_PREVIEW
}

enum CandidateTestRunStatus {
  QUEUED
  RUNNING
  SUCCEEDED
  FAILED
  CANCELED
}

enum ReplyThreadStatus {
  OPEN
  CLOSED
}

enum ReplyDirection {
  INBOUND
  OUTBOUND
}

enum ReplyMessageStatus {
  RECEIVED
  SENT
  FAILED
}

enum TelegramNotificationStatus {
  QUEUED
  SENT
  FAILED
  SKIPPED
}

enum ReplyDetectionStatus {
  RECEIVED
  LINKED
  UNMATCHED
  FAILED
}
```

## Implement candidate test models

### CandidateTestRun

```ts
CandidateTestRun {
  id: string
  campaignId: string
  createdByUserId: string
  runType: CandidateTestRunType
  status: CandidateTestRunStatus
  laneModeSnapshot: string           // B or DUAL only
  discoveryConfigSnapshotJson: json
  geographyModeSnapshot: string
  geographicCoverageSnapshotJson?: json
  llmModelUsed: string               // gpt-5.4
  webSearchEnabledSnapshot: boolean
  maxCandidates: number              // hard cap 5
  startedAt?: datetime
  completedAt?: datetime
  failureReason?: string
  createdAt: datetime
}
```

### CandidateTestResult

```ts
CandidateTestResult {
  id: string
  candidateTestRunId: string
  organizationNameNormalized: string
  organizationDomain?: string
  organizationWebsite?: string
  organizationGeography?: string
  fullNameNormalized?: string
  roleTitle?: string
  workEmail?: string
  linkedInUrl?: string
  confidenceScore?: number
  qualityMetadataJson?: json
  provenanceJson: json
  orderIndex: number
  createdAt: datetime
}
```

### CandidateTestArtifact

```ts
CandidateTestArtifact {
  id: string
  candidateTestRunId: string
  artifactType: string              // REQUEST, RAW_OUTPUT, NORMALIZED_PREVIEW, ERROR
  payloadJson: json
  createdAt: datetime
}
```

## Implement reply detection and persistence models

### InboundReplyDetectionEvent

```ts
InboundReplyDetectionEvent {
  id: string
  provider: string                  // SENDGRID
  providerMessageId?: string
  providerThreadKey?: string
  detectedFromEmail: string
  detectedToEmail: string
  detectedSubject?: string
  detectedAt: datetime
  rawPayloadJson: json
  status: ReplyDetectionStatus
  failureReason?: string
  matchedCampaignId?: string
  matchedDispatchJobId?: string
  matchedReplyThreadId?: string
  createdAt: datetime
}
```

### ReplyThread

```ts
ReplyThread {
  id: string
  campaignId: string
  outboundCandidateId?: string
  sendingIdentityId: string
  originatingDispatchJobId?: string
  providerThreadKey?: string
  providerMessageIdRoot?: string
  subject: string
  status: ReplyThreadStatus
  firstInboundAt?: datetime
  lastMessageAt?: datetime
  createdAt: datetime
  updatedAt: datetime
}
```

### ReplyMessage

```ts
ReplyMessage {
  id: string
  replyThreadId: string
  direction: ReplyDirection
  status: ReplyMessageStatus
  providerMessageId?: string
  inReplyToProviderMessageId?: string
  fromEmail: string
  toEmail: string
  subject: string
  bodyText: string
  bodyHtml?: string
  receivedAt?: datetime
  sentAt?: datetime
  sourceDetectionEventId?: string
  sourceDispatchJobId?: string
  createdAt: datetime
}
```

### ReplyDispatchAttempt

```ts
ReplyDispatchAttempt {
  id: string
  replyMessageId: string
  replyThreadId: string
  sendingIdentityId: string
  provider: string                 // SENDGRID
  providerMessageId?: string
  status: ReplyMessageStatus
  startedAt?: datetime
  completedAt?: datetime
  failureReason?: string
  providerResponseJson?: json
  createdAt: datetime
}
```

### CampaignReplySummary

```ts
CampaignReplySummary {
  id: string
  campaignId: string
  totalReplyThreadCount: number
  openReplyThreadCount: number
  inboundReplyCount: number
  unreadInboundReplyCount: number
  outboundReplyCount: number
  lastReplyAt?: datetime
  updatedAt: datetime
}
```

Note: if the repo already has a read/unread model, integrate with it. If not, add a simple boolean or timestamp mechanism compatible with `unreadInboundReplyCount`.

## Implement Telegram models

### TelegramIntegration

```ts
TelegramIntegration {
  id: string
  isEnabled: boolean
  botTokenRef: string
  targetChatId: string
  updatedAt: datetime
}
```

If Phase 1 provider config already stores Telegram details, prefer extending or linking that model rather than duplicating secrets. Store references, not raw secrets, when the repo supports secret refs.

### TelegramReplyNotification

```ts
TelegramReplyNotification {
  id: string
  telegramIntegrationId: string
  replyThreadId: string
  inboundReplyMessageId: string
  status: TelegramNotificationStatus
  payloadSnapshotJson: json
  queuedAt?: datetime
  sentAt?: datetime
  failedAt?: datetime
  failureReason?: string
  createdAt: datetime
}
```

## Relationships and indexes

Add foreign keys/relations according to repo convention:

- `CandidateTestRun.campaignId -> Campaign.id`
- `CandidateTestRun.createdByUserId -> User.id`
- `CandidateTestResult.candidateTestRunId -> CandidateTestRun.id`
- `CandidateTestArtifact.candidateTestRunId -> CandidateTestRun.id`
- `InboundReplyDetectionEvent.matchedCampaignId -> Campaign.id`, optional
- `InboundReplyDetectionEvent.matchedDispatchJobId -> DispatchJob.id`, optional
- `InboundReplyDetectionEvent.matchedReplyThreadId -> ReplyThread.id`, optional
- `ReplyThread.campaignId -> Campaign.id`
- `ReplyThread.outboundCandidateId -> OutboundCandidate.id`, optional
- `ReplyThread.sendingIdentityId -> SendingIdentity.id`
- `ReplyThread.originatingDispatchJobId -> DispatchJob.id`, optional
- `ReplyMessage.replyThreadId -> ReplyThread.id`
- `ReplyMessage.sourceDetectionEventId -> InboundReplyDetectionEvent.id`, optional
- `ReplyMessage.sourceDispatchJobId -> DispatchJob.id`, optional
- `ReplyDispatchAttempt.replyMessageId -> ReplyMessage.id`
- `ReplyDispatchAttempt.replyThreadId -> ReplyThread.id`
- `ReplyDispatchAttempt.sendingIdentityId -> SendingIdentity.id`
- `CampaignReplySummary.campaignId -> Campaign.id`
- `TelegramReplyNotification.telegramIntegrationId -> TelegramIntegration.id`
- `TelegramReplyNotification.replyThreadId -> ReplyThread.id`
- `TelegramReplyNotification.inboundReplyMessageId -> ReplyMessage.id`

Recommended indexes:

- candidate test runs by `campaignId`, `createdAt`, `status`
- candidate test results by `candidateTestRunId`, `orderIndex`
- inbound events by `providerMessageId`, `providerThreadKey`, `status`, `detectedAt`
- reply threads by `campaignId`, `status`, `lastMessageAt`
- reply messages by `replyThreadId`, `createdAt`, `direction`
- reply summaries unique by `campaignId`
- Telegram notifications by `status`, `createdAt`

## Data defaults

Defaults:

- `CandidateTestRun.status = QUEUED`
- `CandidateTestRun.maxCandidates = 5`, with a hard validation/cap
- `ReplyThread.status = OPEN`
- `TelegramReplyNotification.status = QUEUED`
- reply summary counts default to `0`

## Do not

- Do not write candidate test results into `OutboundCandidate`.
- Do not add candidate-test promotion models.
- Do not implement global inbox models unless already present and required.
- Do not store raw Telegram bot tokens in plain model fields if the repo has a secret-ref pattern.
- Do not delete or weaken Phase 5 dispatch provider message tracking; Phase 7 relies on it.

## Verification

Run ORM generation/migration commands and repo-native verification, such as:

```bash
pnpm prisma generate
pnpm prisma migrate dev
pnpm typecheck
pnpm build
```

Use the repo's actual package scripts if different.

## Required response

Report:

- Files changed.
- Migration name/path.
- New enums/models added.
- Verification commands and results.
- Any deviations from this contract.

## Stop point

Stop after data model/migration verification. Do not implement services, APIs, or UI yet.
