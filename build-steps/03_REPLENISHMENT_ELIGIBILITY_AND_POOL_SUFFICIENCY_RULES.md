# AgencyOS v2 Phase 6 — Weekly Replenishment

This file is part of an additive coding-agent handoff pack. Phase 6 assumes Phases 1–5 are already implemented and verified.

Core Phase 6 rule: implement weekly lane-B replenishment for ACTIVE B/DUAL campaigns only. Do not implement replies, Telegram, candidate tests, multi-campaign launch, manual top-up experimentation, or dynamic replenishment tuning.


# 03 — Replenishment Eligibility and Pool Sufficiency Rules

## Expected code changes

Yes.

## Purpose

Implement deterministic, testable Phase 6 rules for replenishment eligibility, weekly demand, target pool size, deficit, and pool sufficiency.

## Implement rule modules

Create or extend a focused validation/rules module. Keep this logic independent of controllers and UI.

Recommended exported functions:

```ts
computeWeeklyRequiredCandidates(dailyDispatchTarget, activeDispatchDaysCount): number
computeTargetPoolSize(weeklyRequiredCandidates, bufferPercent = 20): number
computeDeficit(targetPoolSize, readyCandidateCount): number
computePoolSufficiencyStatus(readyCandidateCount, weeklyRequiredCandidates, targetPoolSize): 'SUFFICIENT' | 'BELOW_TARGET' | 'DEPLETED'
evaluateReplenishmentEligibility(campaignContext): EligibilityResult
```

## Required rules

### Weekly required candidates

```text
weeklyRequiredCandidates = dailyDispatchTarget × activeDispatchDaysCount
```

### Target pool size

```text
targetPoolSize = round(weeklyRequiredCandidates × 1.2)
```

or:

```text
targetPoolSize = round(weeklyRequiredCandidates × (1 + bufferPercent / 100))
```

### Deficit

```text
deficitCount = max(0, targetPoolSize - readyCandidateCount)
```

### Ready count

Count only:

```text
OutboundCandidate.status = READY
```

Do not count `DISPATCHED`, `REPLIED`, `REJECTED`, `SUPPRESSED`, or historical non-ready candidates.

### Eligibility

A campaign is eligible only when all are true:

- campaign status is `ACTIVE`
- lane mode is `B` or `DUAL`
- discovery config exists
- OpenAI provider/capability is configured/enabled
- OpenAI web search is enabled
- campaign is not paused
- replenishment profile is enabled

### Skip/block mapping

Return clear eligibility results:

- Lane A -> `INELIGIBLE`, `NOT_APPLICABLE_LANE_A`
- not active -> `INELIGIBLE`, `CAMPAIGN_NOT_ACTIVE`
- paused -> `INELIGIBLE`, `CAMPAIGN_PAUSED`
- missing discovery config -> `BLOCKED`, `NO_DISCOVERY_CONFIG`
- OpenAI not configured -> `BLOCKED`, `OPENAI_NOT_CONFIGURED`
- web search disabled -> `BLOCKED`, `OPENAI_WEB_SEARCH_DISABLED`
- bad substrate -> `BLOCKED`, `NO_VALID_SENDING_SUBSTRATE`

## Geography rule

If geography is `NO_PREFERENCE`, replenishment discovery should ignore geography.

If geography is `TARGETED`, return targeted geography constraints to lane-B discovery inputs.

## Do not

- Do not enqueue jobs in this step.
- Do not run OpenAI or candidate pipeline in this step.
- Do not add UI or API routes.

## Tests

Add unit tests for:

- target formula
- deficit formula
- ready-count semantics
- B eligibility
- DUAL eligibility
- A ineligibility
- paused skip
- missing OpenAI web search block
- NO_PREFERENCE geography behavior

## Stop point

Stop after rule modules and tests pass.

## Required final response

Include:

- files changed
- rule functions added
- tests added
- verification commands/results
