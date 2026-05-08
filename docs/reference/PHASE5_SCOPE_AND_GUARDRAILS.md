# Phase 5 Scope and Guardrails

## Phase 5 purpose

Phase 5 exists to turn a launched, candidate-backed campaign into a dispatching campaign runtime.

It should answer:
- when a launched campaign becomes active
- how background jobs orchestrate activation and dispatch
- how candidates are enrolled into a sequence
- how copy is composed before send
- how SendGrid dispatch is executed and recorded
- how pause/unpause affects runtime
- how dashboard and workspace expose live launch/runtime state

## Required prerequisites

The implementation assumes:
- Phase 1 auth shell exists
- Phase 2 campaign substrate exists
- Phase 3 readiness/launch record exists
- Phase 4 candidate pipeline and pool population exists

## In scope

Implement:
- launch execution after accepted launch record
- activation gating
- campaign runtime state
- background job model
- candidate enrollment into sequence
- dispatch planning
- outbound message composition
- SendGrid send execution and persistence
- provider message/event persistence
- pause/unpause runtime controls
- dashboard runtime visibility
- campaign workspace runtime section

## Out of scope

Do not implement:
- weekly replenishment automation
- pre-launch candidate test execution
- live reply ingestion
- Telegram alerts
- reply window
- multi-campaign launch execution
- advanced recovery orchestration beyond core runtime
- provider webhook ingestion for delivery/reply analytics

## Access policy

Only authenticated ADMIN users may access or operate Phase 5 runtime controls.

Do not add non-admin roles.
Do not expose runtime APIs publicly.
Do not bypass existing Phase 1 backend auth/session enforcement.

### Cross-origin web-console hosting clarification

In deployments where web-console and API run on different origins, frontend middleware cookie presence alone is not a reliable authorization source. Runtime access control authority remains backend-enforced via authenticated session checks and protected API outcomes.

## Provider policy

SendGrid is the outbound dispatch provider.
OpenAI is the LLM provider.
Outbound copy composition uses `gpt-5.2`.
Lane A normalization remains `gpt-5.2` from Phase 4.
Lane B identification remains `gpt-5.4` from Phase 4.
Lane B requires OpenAI web search enabled from earlier phases.

Telegram remains future runtime integration, not Phase 5 execution scope.

## Safety and environment guardrails

Because Phase 5 sends email, the implementation must be conservative:
- respect existing environment/provider config conventions
- require SendGrid configured and enabled before real sends
- prefer sandbox/test mode in non-production if available
- never hardcode real secrets
- never silently send when provider configuration is missing or disabled
- persist every send attempt before/around provider execution
- capture failure reasons without crashing the whole runtime

## Status semantics

`LAUNCHED` means launch accepted and candidate population may exist.

`ACTIVE` means dispatch runtime is operational and the campaign is dispatch-capable.

`PAUSED` means no new planning or new sends should be created; in-flight attempts may complete.

Do not mark a campaign `ACTIVE` until activation validation passes.

## Pause semantics

Pause:
- allowed only from `ACTIVE`
- transitions campaign to `PAUSED`
- blocks new dispatch planning
- cancels/skips queued unsent jobs according to explicit policy
- allows already in-progress send attempts to finish
- writes runtime event

Unpause:
- allowed only from `PAUSED`
- transitions campaign to `ACTIVE`
- resumes dispatch planning from existing enrollments and schedule
- writes runtime event
