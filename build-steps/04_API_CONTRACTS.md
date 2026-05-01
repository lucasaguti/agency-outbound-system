# API Contracts — Phase 2

All Phase 2 APIs are protected by existing Phase 1 admin authentication unless explicitly stated otherwise. There are no public Phase 2 APIs.

## Standard error behavior

- `401` unauthenticated or invalid session
- `403` non-admin if such a state can exist, though Phase 2 should only have ADMIN
- `404` record not found
- `400` or `422` validation error
- `409` uniqueness/conflict error
- `500` unexpected server error

Recommended validation error body:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please fix the highlighted fields.",
    "fields": {
      "name": "Name is required."
    }
  }
}
```

## Catalog APIs

Use a consistent CRUD pattern for each catalog.

### Playbooks

```http
GET /api/playbooks
POST /api/playbooks
GET /api/playbooks/:id
PATCH /api/playbooks/:id
```

Create/update body:

```json
{
  "name": "Founder-led outbound",
  "description": "High-level outbound strategy.",
  "isActive": true
}
```

### Offers

```http
GET /api/offers
POST /api/offers
GET /api/offers/:id
PATCH /api/offers/:id
```

### Sequence presets

```http
GET /api/sequence-presets
POST /api/sequence-presets
GET /api/sequence-presets/:id
PATCH /api/sequence-presets/:id
POST /api/sequence-presets/:id/steps
PATCH /api/sequence-presets/:id/steps/:stepId
DELETE /api/sequence-presets/:id/steps/:stepId
```

Step body:

```json
{
  "stepNumber": 1,
  "name": "Initial outreach",
  "waitDaysAfterPrevious": 0,
  "templateRecommendationNotes": "Use primary value prop template.",
  "isActive": true
}
```

### Templates

```http
GET /api/templates
POST /api/templates
GET /api/templates/:id
PATCH /api/templates/:id
```

Body:

```json
{
  "name": "Primary intro email",
  "channel": "EMAIL",
  "subjectTemplate": "Quick question for {{companyName}}",
  "bodyTemplate": "Hi {{firstName}}, ...",
  "isActive": true
}
```

### Geography

```http
GET /api/geographic-coverages
POST /api/geographic-coverages
GET /api/geographic-coverages/:id
PATCH /api/geographic-coverages/:id
POST /api/geographic-coverages/:id/rules
PATCH /api/geographic-coverages/:id/rules/:ruleId
DELETE /api/geographic-coverages/:id/rules/:ruleId
```

Coverage body:

```json
{
  "name": "No preference",
  "mode": "NO_PREFERENCE",
  "description": "Geography will not affect campaign behavior.",
  "isActive": true
}
```

Rules:

- If coverage mode is `NO_PREFERENCE`, rule endpoints should reject create/update with a validation error or be disabled in UI.
- If mode is `TARGETED`, rule creation should require at least one location field.

### Sending identities

```http
GET /api/sending-identities
POST /api/sending-identities
GET /api/sending-identities/:id
PATCH /api/sending-identities/:id
```

Body:

```json
{
  "label": "Default SendGrid identity",
  "fromName": "AgencyOS",
  "fromEmail": "outbound@example.com",
  "replyToEmail": "replies@example.com",
  "provider": "SENDGRID",
  "status": "ACTIVE",
  "isDefault": true,
  "isVerified": true,
  "verificationNotes": "Manually verified in provider account."
}
```

Rules:

- `provider` is `SENDGRID` in Phase 2.
- Do not call SendGrid.
- If setting `isDefault = true`, unset other defaults if repository supports this cleanly.

## Campaign APIs

### Dashboard summary

```http
GET /api/campaigns/dashboard
```

Response should include:

- total campaigns
- draft campaigns
- ready campaigns
- sending identity summary
- campaign rows with substrate completeness

### Campaign list

```http
GET /api/campaigns
```

Optional query options:

- `status`
- `q`
- `page` or `cursor`

### Create campaign draft

```http
POST /api/campaigns
```

Minimal body:

```json
{
  "name": "Q2 SaaS outreach",
  "laneMode": "DUAL"
}
```

Optional fuller body:

```json
{
  "name": "Q2 SaaS outreach",
  "laneMode": "DUAL",
  "playbookId": "pb_123",
  "offerId": "off_123",
  "sequencePresetId": "sp_123",
  "geographicCoverageId": "geo_123",
  "sendingIdentityId": "si_123",
  "dispatchSchedule": {
    "timezone": "America/New_York",
    "dispatchDays": ["MON", "TUE", "WED", "THU", "FRI"],
    "dailyDispatchTarget": 50,
    "sendWindowStart": "09:00",
    "sendWindowEnd": "17:00"
  },
  "templateAssignments": [
    {
      "templateId": "tmpl_123",
      "sequenceStepId": "step_123",
      "orderIndex": 1
    }
  ]
}
```

Behavior:

- Create as `DRAFT`.
- Save partial substrate.
- Recompute substrate snapshot.
- Set `READY` only when complete.

### Campaign detail

```http
GET /api/campaigns/:id
```

Response should include campaign, selected catalog records, dispatch schedule, resolved sequence/steps, template assignments, and latest substrate snapshot.

### Update campaign

```http
PATCH /api/campaigns/:id
```

Behavior:

- If `sequencePresetId` changes, resolve/re-resolve campaign-owned sequence.
- Recompute substrate snapshot after save.
- Set status `READY` only if snapshot is complete.
- Set/downgrade status `DRAFT` if required substrate is incomplete.

### Update dispatch schedule

```http
PUT /api/campaigns/:id/dispatch-schedule
```

Body:

```json
{
  "timezone": "America/New_York",
  "dispatchDays": ["MON", "TUE", "WED", "THU", "FRI"],
  "dailyDispatchTarget": 50,
  "sendWindowStart": "09:00",
  "sendWindowEnd": "17:00"
}
```

### Resolve sequence

```http
POST /api/campaigns/:id/resolve-sequence
```

Body:

```json
{
  "sequencePresetId": "sp_123"
}
```

### Template assignments

```http
PUT /api/campaigns/:id/template-assignments
```

Body:

```json
{
  "assignments": [
    {
      "templateId": "tmpl_123",
      "sequenceStepId": "step_123",
      "orderIndex": 1
    }
  ]
}
```

### Substrate snapshot

```http
GET /api/campaigns/:id/substrate-snapshot
POST /api/campaigns/:id/recompute-substrate-snapshot
```

## Endpoints that must not exist in Phase 2

Do not implement active versions of:

```http
POST /api/campaigns/:id/launch
POST /api/campaigns/:id/pause
POST /api/campaigns/:id/unpause
POST /api/campaigns/:id/candidates/import
POST /api/campaigns/:id/candidates/discover
POST /api/campaigns/:id/candidate-tests
POST /api/dispatch/jobs
POST /api/replies
POST /api/telegram/notify
POST /api/sendgrid/send
```
