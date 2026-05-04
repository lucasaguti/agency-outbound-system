# AgencyOS v2 Phase 7 — Optional Test System, Replies, Telegram, Reply Window

This file is part of an additive coding-agent handoff pack. Phase 7 assumes Phases 1–6 are already implemented and verified.

Core Phase 7 rule: add optional B/DUAL candidate tests, reply detection/persistence, Telegram reply notifications, reply counts, and a per-campaign reply window. Do not implement candidate-test promotion, auto-replies, global inbox, reply classification automation, deliverability analytics, or multi-user inbox roles.


# 03 — Candidate Test Validation and Services

## Expected code changes

Yes.

## Purpose

Implement the optional candidate-test service layer for lane `B` and `DUAL` campaigns. Candidate tests preview lane-B identification quality and must remain isolated from the production candidate pool.

## Implement service seams

Add or extend services using repo conventions:

- `CandidateTestService`
- `CandidateTestArtifactService`
- provider adapter calls needed for lane-B preview identification

## Candidate test eligibility

A candidate test may run only when:

- current user is authenticated admin;
- campaign exists;
- campaign lane mode is `B` or `DUAL`;
- campaign has enough substrate/discovery context for lane-B identification to be meaningful;
- `CampaignCandidateDiscoveryConfig` exists;
- OpenAI provider is configured;
- OpenAI web search is enabled;
- requested `maxCandidates <= 5`.

For `DUAL`, test only the lane-B identification side. Do not test or reprocess lane-A CSV in this phase.

## Run types

Support:

- `DRY_PREVIEW`: validate config and store/request diagnostic artifacts if useful; no production effects.
- `LIVE_PREVIEW`: execute identification preview capped at 5 candidates and store isolated `CandidateTestResult` records.

## Required behavior

On test start:

1. Load campaign, lane mode, discovery config, geography, and provider capability.
2. Validate eligibility.
3. Create `CandidateTestRun` with snapshots:
   - lane mode
   - discovery config
   - geography mode/coverage
   - `llmModelUsed = gpt-5.4`
   - web search enabled snapshot
   - max candidates, capped at 5
4. Create a `REQUEST` artifact with sanitized request summary.
5. Mark run `RUNNING`.
6. For `LIVE_PREVIEW`, call or stub-through the existing lane-B identification provider seam in a repo-consistent way.
7. Normalize preview outputs into the same candidate shape as production, but persist only to `CandidateTestResult`.
8. Store artifacts for raw output, normalized preview, or error.
9. Mark run `SUCCEEDED` or `FAILED`.

## Isolation invariant

Candidate test execution must never:

- insert into `OutboundCandidate`;
- create production `CandidateSourceRun` unless the repo already has a dedicated `TEST` source-run pattern and it is isolated;
- update pool summaries;
- affect campaign launch/readiness except optional advisory UI copy.

## Geography behavior

- If geography mode is `NO_PREFERENCE`, do not include geography as an identification constraint.
- If geography mode is `TARGETED`, include geographic coverage in the preview request snapshot and provider input.

## Do not

- Do not promote test results.
- Do not add candidate approval/rejection workflows.
- Do not implement lane-A candidate tests.
- Do not create a global candidate-quality governance surface.

## Verification

Add or update tests for:

- lane A cannot run candidate test;
- B and DUAL can run when OpenAI web search is enabled;
- max candidates is capped at 5;
- test results do not create `OutboundCandidate` records;
- failed provider call marks run failed and creates error artifact.

Run repo-native verification:

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Required response

Report files changed, service names, tests added, verification results, and any provider-stub behavior.

## Stop point

Stop after candidate-test services. Do not add APIs or UI yet unless the repo requires minimal exports.
