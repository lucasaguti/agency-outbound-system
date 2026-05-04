# Phase 7 Scope and Guardrails Reference

## In scope

- Optional candidate tests for lane B and DUAL.
- Candidate test artifacts/results isolated from production pool.
- Inbound reply detection events.
- Reply threads, reply messages, and outbound reply attempts.
- Campaign reply summaries for dashboard/workspace counts.
- Telegram reply notifications for inbound linked replies.
- Candidate test UI in campaign workspace.
- Per-campaign reply window at `/app/campaigns/:id/replies` or repo equivalent.

## Out of scope

- Candidate test promotion into live pool.
- Auto-replies, auto-drafts, reply classification, and intent tagging.
- Global inbox across all campaigns.
- Reply assignments, multi-user inbox roles, or SLA tracking.
- Full deliverability analytics and bounce intelligence.
- Telegram action buttons.

## Critical invariants

- Candidate tests never write into `OutboundCandidate`.
- Live preview cannot exceed 5 candidates.
- DUAL tests only the lane-B identification side.
- Telegram failure does not block reply persistence.
- Outbound replies use the originating thread/campaign sending identity.
