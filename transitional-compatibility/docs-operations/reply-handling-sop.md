# Reply Handling SOP (Pilot)

## Purpose
Standard process for inbound reply handling, stop intents, and SLA tracking.

## Trigger
New inbound message event or inbound parse webhook.

## Procedure
1. Validate inbound event authenticity and parse payload acceptance.
2. Confirm thread association and message persistence.
3. Classify intent:
   - stop / unsubscribe
   - interest / booking
   - objection / complaint
4. For stop intent:
   - apply suppression immediately
   - verify future sends are blocked
5. For non-stop operational replies:
   - create/update SLA tracking record
   - route to operator queue when manual action required

## Validation
- Reply is visible in thread history.
- STOP intents enforce suppression block behavior.
- SLA item exists for actionable replies.

## Escalation
- If repeated negative sentiment or complaint cluster is observed, execute incident SOP.

