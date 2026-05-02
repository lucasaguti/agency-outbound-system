# Phase 5 Runtime Service Contracts

Keep services narrow. Do not collapse runtime into one giant campaign service.

## CampaignLaunchService

Responsibilities:
- validate launch eligibility
- create or accept launch record
- set campaign to `LAUNCHED`
- update launch record status to activation queued where appropriate
- create `CAMPAIGN_ACTIVATION` background job
- return launch + activation state

Do not:
- directly compose or send messages
- implement replies or Telegram alerts

## CampaignActivationService

Responsibilities:
- load launch record and campaign
- validate activation gates
- create/update `CampaignActivationRecord`
- enroll ready candidates into campaign sequence
- set campaign to `ACTIVE` when successful
- queue/trigger dispatch planning
- write activation dispatch events

Activation succeeds when:
- accepted launch record exists
- at least one READY candidate exists
- sending identity valid
- sequence valid
- schedule valid

## BackgroundJobService

Responsibilities:
- create background job records
- claim/start jobs if repo has a worker loop
- update attempts/status/timestamps
- persist failure reasons
- keep all job behavior idempotent where possible

Required job types:
- `CAMPAIGN_ACTIVATION`
- `DISPATCH_PLANNING`
- `MESSAGE_COMPOSITION`
- `SENDGRID_DISPATCH`

If the repo does not yet have a worker queue:
- implement a minimal durable job table and service seam
- optionally run jobs synchronously behind an explicit service call for Phase 5 acceptance tests
- do not fake success without records

## CampaignEnrollmentService

Responsibilities:
- enroll READY outbound candidates for an ACTIVE campaign
- ensure one enrollment per candidate per campaign
- initialize first-step state
- update enrollment after sends
- mark enrollment complete when sequence is exhausted

## DispatchPlanningService

Responsibilities:
- determine if today is a dispatch day in campaign timezone
- apply daily dispatch target as cap
- select eligible enrollments
- create `DispatchPlanningRun`
- create `DispatchJob` records
- prevent duplicate pending jobs for the same enrollment/step
- queue composition jobs

## MessageCompositionService

Responsibilities:
- compose message artifact for a dispatch job
- use template-first composition
- include candidate context, playbook, offer, sequence step
- snapshot `llmModelUsed = gpt-5.2`
- persist `MessageArtifact`
- update dispatch job state

Implementation policy:
- if the repo has provider abstraction, use it
- if provider is not configured in local/test, provide deterministic test composition where appropriate
- do not send during composition

## SendGridDispatchService

Responsibilities:
- validate send readiness
- create `SendGridDispatchAttempt`
- send via SendGrid provider when enabled
- capture provider response and providerMessageId
- update dispatch job, attempt, enrollment, events, and runtime summary

Safety:
- do not hardcode secrets
- fail closed when SendGrid is not configured/enabled
- use provider sandbox/test mode in non-production if available

## CampaignPauseService

Responsibilities:
- pause ACTIVE campaigns
- unpause PAUSED campaigns
- block/resume planning
- cancel/skip queued unsent jobs according to explicit policy
- write runtime events
- refresh runtime summary

## CampaignRuntimeSummaryService

Responsibilities:
- compute and persist runtime counts
- support dashboard/workspace payloads
- include latest launch/activation/planning references

## CampaignRuntimeInspectionService

Optional but useful.

Responsibilities:
- load runtime payload for workspace
- list dispatch jobs with artifact/attempt summaries
- list enrollments and sequence state
- load event feed
