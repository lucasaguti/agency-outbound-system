# UI Route and State Contracts — Phase 2

Use existing Phase 1 auth shell, protected layout, and styling conventions.

## Protected navigation

Sidebar/navigation should include:

- Dashboard
- Campaigns
- Playbooks
- Offers
- Sequence Presets
- Templates
- Geography
- Sending Identities
- System Status

Do not include active launch, candidate, reply, Telegram, or dispatch runtime pages.

## Global protected states

All protected Phase 2 pages should handle:

- `LOADING`
- `READY`
- `EMPTY`
- `VALIDATION_ERROR`
- `NETWORK_ERROR`
- `UNAUTHORIZED`
- `SAVING`
- `SAVED`

Unauthorized behavior:

- If session bootstrap fails, redirect to `/login`.
- If a protected API returns 401, clear local auth/session state and redirect to `/login`.

## `/app` — dashboard

Purpose: first page after login and Phase 2 campaign dashboard.

Top cards:

- Total campaigns
- Draft campaigns
- Ready campaigns
- Sending identity status summary

Campaign table columns:

- campaign name
- status
- lane mode
- playbook
- offer
- sequence preset
- geographic coverage
- sending identity label/status
- daily dispatch target
- dispatch days summary
- substrate completeness status
- actions: view/edit

Rules:

- Hide launch, pause, unpause, candidate tests, CSV upload, reply, and dispatch controls.
- If design requires showing future controls, they must be disabled with explanatory text.

Empty state:

> No campaigns yet. Create a campaign draft to configure substrate.

Primary action:

- `Create campaign`

## `/app/campaigns/new`

Purpose: create a campaign draft.

Recommended behavior:

- Start with campaign basics.
- Allow save with minimal valid data: name and lane mode.
- After first save, redirect to `/app/campaigns/:id` or keep the wizard in edit mode.
- Allow optional substrate fields if catalogs already exist.

## `/app/campaigns/:id` — campaign workspace

Purpose: central substrate editing workspace.

### Section 1 — Campaign basics

Fields:

- campaign name
- lane mode
- timezone
- dispatch days
- daily dispatch target
- send window start
- send window end

Show derived schedule values:

- active dispatch days count
- weekly required candidates
- target pool size

Label derived values as planning numbers only; no candidate population exists yet.

### Section 2 — Required launch components

Fields/components:

- playbook selector
- offer selector
- sequence preset selector
- sequence preview/resolution state
- templates assignment area
- geographic coverage selector
- sending identity selector/status summary
- link to sending identity detail page

Sequence preview:

- show ordered steps
- show wait days
- show assigned template if available
- show unassigned state clearly

### Section 3 — Substrate completeness

Display:

- `COMPLETE` or `INCOMPLETE`
- missing items list
- next-action text

No launch button.

## Catalog route pattern

Use these route shapes or repository-native equivalents:

```txt
/app/playbooks
/app/playbooks/new
/app/playbooks/:id

/app/offers
/app/offers/new
/app/offers/:id

/app/sequence-presets
/app/sequence-presets/new
/app/sequence-presets/:id

/app/templates
/app/templates/new
/app/templates/:id

/app/geography
/app/geography/new
/app/geography/:id

/app/sending-identities
/app/sending-identities/new
/app/sending-identities/:id
```

## Catalog list pages

Each catalog list page should include:

- title
- short explanation
- create button
- search/filter input where simple
- active/inactive status
- table or card list
- empty state
- row action: edit/view

## Catalog detail/edit pages

Each detail/edit page should include:

- form fields
- validation messages
- loading state
- save/cancel
- active toggle where applicable
- save success/failure outcome

## Sequence preset detail UX

Fields:

- name
- description
- active toggle

Step list:

- step number
- name
- wait days after previous
- template recommendation notes
- active toggle
- add/edit/remove/reorder where practical

## Geography detail UX

If `NO_PREFERENCE`:

- hide or disable rule builder
- show helper text: `Geography will not affect campaign behavior.`

If `TARGETED`:

- show rule builder
- fields: country code, region, city, postal prefix
- allow ordered rules

## Sending identity detail UX

Fields:

- label
- from name
- from email
- reply-to email
- provider: SENDGRID
- status
- is default
- is verified
- verification notes

Do not call SendGrid.
