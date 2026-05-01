# Phase 3 UI/UX Contracts

## Central workspace routes

- `/app/campaigns/new`
- `/app/campaigns/:id`

The workspace should be a multi-section single-page workflow.

## Section 1 — Campaign basics

Fields:
- campaign name
- lane mode: A, B, DUAL
- timezone
- dispatch days
- daily dispatch target

UX requirements:
- required indicators
- inline validation
- explicit save or safe auto-save behavior
- changing lane mode immediately updates lane-input requirements

## Section 2 — Required launch components

Fields:
- playbook selector
- offer selector
- sequence preset selector
- sequence preview/resolution state
- template assignment area
- geographic coverage selector
- sending identity status summary with link to identity management

## Section 3 — Lane-specific inputs

Dynamic by lane mode.

Lane A:
- CSV upload metadata/status UI

Lane B:
- discovery configuration form
- OpenAI capability / web-search status summary

DUAL:
- both CSV metadata/status UI and discovery configuration form

Do not normalize or identify candidates in Phase 3.

## Section 4 — Candidate test placeholder

Visible only for B and DUAL.

Disabled/placeholder state:
- label as future feature
- no real execution
- no writes to candidate pool

## Section 5 — Launch readiness

Show five readiness groups:
- Access / auth ready
- Campaign substrate ready
- Lane input ready
- Sending identity ready
- Launch authority ready

For each group show:
- status
- one-line reason
- next action
- expandable checks/details

## Workspace action bar

Actions:
- Save draft
- Revalidate readiness
- Launch campaign

Launch button:
- disabled when `overallReady = false`
- enabled when all groups pass
- opens confirmation modal before launch

Confirmation modal must show:
- campaign name
- lane mode
- daily dispatch target
- required components summary
- warning that candidate population and dispatch runtime are later phases

## Dashboard updates

Dashboard rows should include:
- name
- status
- lane mode
- daily dispatch target
- dispatch days summary
- substrate completeness
- readiness summary
- latest launch status if any
- open workspace action
- launch action only when ready

Pause/unpause controls must remain hidden or disabled because runtime behavior is out of scope.
