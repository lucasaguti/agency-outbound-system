# Incident SOP — Bounce / Complaint Spike

## Purpose
Provide immediate response workflow for deliverability incidents.

## Trigger Conditions
- complaint spike threshold exceeded
- bounce rate anomaly detected
- provider event stream indicates blocklisting risk

## Immediate Actions (First 15 Minutes)
1. Pause affected campaign(s) or sending identities.
2. Confirm suppression protections are active.
3. Capture incident window, campaign IDs, and event counts.

## Investigation
1. Verify event webhook ingestion integrity.
2. Segment impacted recipients (source, list, campaign).
3. Review recent copy/targeting/qualification changes.

## Mitigation
1. Tighten qualification and suppress risky segments.
2. Adjust cadence/volume for the affected campaign.
3. Resume only after complaint/bounce metrics normalize.

## Communication
- Notify operator and pilot stakeholders with:
  - trigger reason
  - scope
  - mitigation actions
  - projected resume criteria

## Exit Criteria
- Campaign remains paused until safeguards are verified.
- Post-incident notes and timeline are recorded.

