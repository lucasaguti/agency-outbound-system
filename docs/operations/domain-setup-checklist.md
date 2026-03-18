# Domain Setup Checklist (Pilot)

## Purpose
Validate sending-domain readiness before campaign launch.

## DNS and Identity Setup
- [ ] Sending identity exists and is linked to the pilot client.
- [ ] SPF record is configured and resolves publicly.
- [ ] DKIM selector records are configured and resolve publicly.
- [ ] Return-path / bounce handling configuration is present.

## Application Readiness
- [ ] Identity readiness endpoint/checks return pass state.
- [ ] No unresolved domain verification blockers are present.
- [ ] At least one template sequence can render and queue.

## Exit Criteria
- [ ] Sending identity readiness checks pass in API.
- [ ] Evidence captured: domain, selectors, verification timestamp.

