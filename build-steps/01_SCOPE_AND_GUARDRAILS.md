# Phase 2 Scope and Guardrails

## Phase 2 name

**Campaign Substrate**

## Phase 2 purpose

Phase 2 establishes reusable campaign setup infrastructure before candidate, launch, dispatch, reply, or notification runtime behavior exists.

It answers:

- What is a campaign?
- What components are required before a campaign can be considered substrate-complete?
- How are reusable playbooks, offers, sequence presets, templates, geography, and sending identities managed?
- How does a sequence preset become a campaign-owned sequence?
- How is dispatch schedule configuration stored?
- How does the admin view and edit campaign substrate state?

## Phase 1 assumptions

Do not regress these:

- account-locked system
- seeded admin account
- only `ADMIN` role
- HTTP-only session or equivalent existing secure session model
- protected `/app/*`
- auth APIs and middleware
- health/preflight visibility
- provider config placeholders

Seed admin defaults remain:

```env
SEED_ADMIN_EMAIL=admin@agencyos.local
SEED_ADMIN_PASSWORD=OperatorPass123!
```

The password seed must not become runtime truth. Store only a password hash.

## In scope

### Catalogs

- Playbooks
- Offers
- Sequence Presets
- Sequence Preset Steps
- Templates
- Geographic Coverage
- Geographic Coverage Rules
- Sending Identities

### Campaign substrate

- Campaign draft model
- Lane mode field: `A`, `B`, `DUAL`
- Campaign dispatch schedule
- Campaign-owned resolved sequence
- Campaign template assignments
- Campaign substrate snapshot/completeness
- Dashboard and workspace UX

### Admin UI

- `/app` dashboard becomes campaign dashboard
- `/app/campaigns`
- `/app/campaigns/new`
- `/app/campaigns/:id`
- catalog list/detail/create/edit pages
- `/app/system-status` retained from Phase 1

## Out of scope

Do not build or expose working UI/API for:

- CSV upload
- CSV normalization
- web discovery parameters
- candidate discovery
- candidate tests
- candidate pool population
- candidate dedupe
- lane-specific candidate jobs
- SendGrid dispatch
- dispatch job generation
- launch activation
- multicampaign launch
- pause/unpause runtime action
- reply logging
- reply window
- Telegram notifications
- OpenAI execution for business logic

## Future-ready only

These concepts may exist as enums or disabled labels, but must not perform runtime behavior:

- `LAUNCHED`
- `ACTIVE`
- `PAUSED`
- `COMPLETED`
- `FAILED`
- pause/unpause
- launch
- reply counts
- runtime dispatch state

## Navigation policy

Sidebar should include:

- Dashboard
- Campaigns
- Playbooks
- Offers
- Sequence Presets
- Templates
- Geography
- Sending Identities
- System Status

Do not include live launch control, candidate tests, reply windows, Telegram controls, or runtime dispatch pages except as clearly disabled/upcoming placeholders if product design requires visibility.

## UX honesty rule

If a feature is not implemented in Phase 2, either hide it or show it as disabled with explicit text such as:

> Available after launch runtime is implemented.

Never make a non-functional feature appear active.
