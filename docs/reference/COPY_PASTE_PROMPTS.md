# Phase 3 Copy-Paste Prompt Patterns

## Generic step prompt

```text
Implement exactly this Phase 3 build step in the repo: build-steps/NN_STEP_NAME.md

Important:
- Follow the step file exactly.
- Do not implement later steps.
- Do not merely summarize, adopt, or register the step.
- If the step says code changes are expected, make the actual repo changes.
- Stop after this step and report files changed, verification commands, results, blockers, and deviations.
```

## Code-changing step prompt

```text
Implement exactly this Phase 3 build step in the repo: build-steps/NN_STEP_NAME.md

This is a code-changing step. Do not acknowledge-only.

Make the actual repository changes required by the step.
Do not implement later Phase 3 steps.
Do not implement out-of-scope candidate execution, dispatch runtime, replies, Telegram execution, pause/unpause runtime, or multicampaign launch.

Stop after this step and report:
- files changed
- migrations generated/applied if any
- verification commands run and results
- blockers/deviations
```
