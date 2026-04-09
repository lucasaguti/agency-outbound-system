/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

function ensureExists(file) {
  if (!fs.existsSync(path.resolve(process.cwd(), file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const text = fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
  if (!text.includes(needle)) {
    throw new Error(`Expected ${label} in ${file}`);
  }
}

function main() {
  const artifactService = "services/api/src/modules/outbound-composition/composition-artifact.service.ts";
  const approvalPolicy = "services/api/src/modules/outbound-composition/outbound-composition-approval-policy.service.ts";
  const envFile = "packages/config/src/env.ts";
  const controller = "services/api/src/modules/outbound-composition/outbound-composition.controller.ts";
  const service = "services/api/src/modules/outbound-composition/outbound-composition.service.ts";
  const runDetail = "apps/web-console/src/features/composition/composition-run-detail-screen.tsx";
  const workbench = "apps/web-console/src/features/composition/composition-workbench-screen.tsx";
  const compositionApi = "apps/web-console/src/features/composition/api/composition-api.ts";
  const matrix = "docs/operations/runtime-validation-matrix.md";
  const rolloutDoc = "docs/operations/composition-pre-handoff-gating-rollout.md";

  [
    artifactService,
    approvalPolicy,
    envFile,
    controller,
    service,
    runDetail,
    workbench,
    compositionApi,
    matrix,
    rolloutDoc
  ].forEach(ensureExists);

  ensureContains(artifactService, "preExecutionStatus", "pre-execution status persistence");
  ensureContains(artifactService, "approvalRequired", "approval-required persistence");
  ensureContains(artifactService, "riskTriggerFlags", "risk-trigger persistence");
  ensureContains(artifactService, "approval_required_before_execution", "execution gating guardrail");
  ensureContains(artifactService, "approval_reason_required", "reason capture enforcement");

  ensureContains(approvalPolicy, "evaluate(input", "approval-policy evaluator");
  ensureContains(approvalPolicy, "guardrail-failure-rate-elevated", "guardrail risk trigger");
  ensureContains(approvalPolicy, "validation-failure-rate-elevated", "validation risk trigger");
  ensureContains(approvalPolicy, "composition-incident-hold", "incident hold risk trigger");

  ensureContains(envFile, "OUTBOUND_COMPOSITION_PREAPPROVAL_GUARDRAIL_FAILURE_THRESHOLD", "guardrail threshold env");
  ensureContains(envFile, "OUTBOUND_COMPOSITION_PREAPPROVAL_VALIDATION_FAILURE_THRESHOLD", "validation threshold env");
  ensureContains(envFile, "OUTBOUND_COMPOSITION_PREAPPROVAL_LOOKBACK_HOURS", "lookback-hours env");

  ensureContains(controller, "runs/:runId/preview-prompt", "preview prompt endpoint");
  ensureContains(controller, "runs/:runId/approve-pre-execution", "approve pre-execution endpoint");
  ensureContains(controller, "runs/:runId/reject-pre-execution", "reject pre-execution endpoint");
  ensureContains(controller, "runs/:runId/execute-approved", "execute-approved endpoint");
  ensureContains(controller, "@Roles(\"ADMIN\")", "admin-only write endpoint role guard");

  ensureContains(service, "outbound_composition.prompt_draft_created", "draft-created event evidence");
  ensureContains(service, "outbound_composition.prompt_pre_execution_approved", "approved event evidence");
  ensureContains(service, "outbound_composition.prompt_pre_execution_rejected", "rejected event evidence");
  ensureContains(service, "outbound_composition.execution_started", "execution-started event evidence");
  ensureContains(service, "admin_write_access_required", "admin-only write enforcement");

  ensureContains(compositionApi, "previewPrompt", "preview prompt API method");
  ensureContains(compositionApi, "approvePreExecution", "approve pre-execution API method");
  ensureContains(compositionApi, "rejectPreExecution", "reject pre-execution API method");
  ensureContains(compositionApi, "executeApproved", "execute-approved API method");

  ensureContains(runDetail, "Pre-execution checkpoint", "run-detail pre-execution section");
  ensureContains(runDetail, "Prompt preview (pre-handoff)", "run-detail prompt preview panel");
  ensureContains(runDetail, "Prompt diff vs last approved snapshot", "run-detail prompt diff view");
  ensureContains(runDetail, "Approve pre-execution", "run-detail approve action");
  ensureContains(runDetail, "Reject pre-execution", "run-detail reject action");
  ensureContains(runDetail, "Only pre-execution events", "timeline pre-execution filter control");

  ensureContains(workbench, "Pre-execution", "workbench pre-execution column");
  ensureContains(workbench, "approval-required", "workbench blocked-state indicator");

  ensureContains(rolloutDoc, "Phase 1 — Data model + hidden APIs", "phase 1 rollout guidance");
  ensureContains(rolloutDoc, "Phase 2 — Admin-only preview and approval", "phase 2 rollout guidance");
  ensureContains(rolloutDoc, "Phase 3 — Production enforcement", "phase 3 rollout guidance");
  ensureContains(rolloutDoc, "Backward compatibility rules", "backward compatibility section");
  ensureContains(rolloutDoc, "Approval backlog", "approval backlog incident notes");
  ensureContains(rolloutDoc, "Stale draft prompts", "stale draft incident notes");

  ensureContains(matrix, "step88:pre-handoff-gating-rollout-and-backward-compatibility", "step88 command in matrix");
  ensureContains(matrix, "RUNTIME88-VERIFY-001", "step88 verifier matrix row");
  ensureContains(matrix, "RUNTIME88-DOCS-001", "step88 docs matrix row");
  ensureContains(matrix, "RUNTIME88-COMPAT-001", "step88 compatibility matrix row");
  ensureContains(matrix, "RUNTIME88-RBAC-001", "step88 rbac matrix row");

  ensureContains(
    "package.json",
    "step88:pre-handoff-gating-rollout-and-backward-compatibility",
    "step88 script wiring"
  );
  ensureContains(
    "package.json",
    "verify:step88-pre-handoff-gating-rollout-and-backward-compatibility",
    "step88 verifier script wiring"
  );

  console.log("verify-step-88-pre-handoff-gating-rollout-and-backward-compatibility:ok", {
    verified: [
      artifactService,
      approvalPolicy,
      envFile,
      controller,
      service,
      runDetail,
      workbench,
      compositionApi,
      matrix,
      rolloutDoc,
      "package.json"
    ]
  });
}

main();

