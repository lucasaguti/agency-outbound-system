# Phase 7 API and UI Reference

## Candidate test APIs

- `POST /api/campaigns/:id/candidate-test`
- `GET /api/candidate-test-runs/:id`
- `GET /api/campaigns/:id/candidate-test-runs`

## Reply APIs

- `GET /api/campaigns/:id/replies/summary`
- `GET /api/campaigns/:id/replies/threads`
- `GET /api/reply-threads/:id`
- `POST /api/reply-threads/:id/reply`
- `POST /api/provider/sendgrid/inbound-reply`

## Workspace UI

Add candidate-test panel inside campaign workspace. Show only for B/DUAL campaigns. Display preview-only results and artifacts.

## Dashboard UI

Add reply counts, unread reply counts, last reply time, and `View replies` action.

## Reply window UI

Route equivalent: `/app/campaigns/:id/replies`.

Layout:

- Thread list.
- Thread messages panel.
- Sending identity context.
- Plain text reply composer.
