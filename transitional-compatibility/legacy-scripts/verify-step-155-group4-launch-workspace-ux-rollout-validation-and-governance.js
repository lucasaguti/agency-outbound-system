/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

function read(file) {
  return fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
}

function ensureExists(file) {
  if (!fs.existsSync(path.resolve(process.cwd(), file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const text = read(file);
  if (!text.includes(needle)) {
    throw new Error(`Expected ${label} in ${file}`);
  }
}

function main() {
  const workspaceFile = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const createFile = "apps/web-console/src/features/admin/campaigns/campaign-create-screen.tsx";
  const detailFile = "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx";
  const workspaceHomeFile = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-home-screen.tsx";
  const docsWorkspace = "docs/operations/campaign-launch-workspace-rollout-and-governance.md";
  const docsChecklist = "docs/operations/campaign-launch-checklist.md";
  const packageJson = "package.json";

  [workspaceFile, createFile, detailFile, workspaceHomeFile, docsWorkspace, docsChecklist, packageJson].forEach(ensureExists);

  // Step 150: fixed required-card model + required/optional hierarchy.
  ensureContains(workspaceFile, "const fixedRequiredCardModel", "fixed required-card model in workspace");
  ensureContains(workspaceFile, "Lead Readiness", "lead readiness card title in workspace");
  ensureContains(workspaceFile, "Message Readiness", "message readiness card title in workspace");
  ensureContains(workspaceFile, "Delivery Readiness", "delivery readiness card title in workspace");
  ensureContains(workspaceFile, "Launch Authority Readiness", "launch authority readiness card title in workspace");

  // Step 151: per-card reason/next action/evidence.
  ensureContains(workspaceFile, "<strong>Reason:</strong>", "per-card reason label in workspace");
  ensureContains(workspaceFile, "<strong>Next action:</strong>", "per-card next action label in workspace");
  ensureContains(workspaceFile, "<summary>Evidence</summary>", "per-card evidence section in workspace");

  // Step 152: campaign-type optional visibility and promotion clarity.
  ensureContains(workspaceFile, "optionalSectionExpanded", "optional section expansion state in workspace");
  ensureContains(workspaceFile, "collapsed by default", "business optional collapsed default copy");
  ensureContains(workspaceFile, "visible by default", "agency optional visible default copy");
  ensureContains(workspaceFile, "PROMOTED REQUIRED", "promoted required label clarity in workspace");

  // Step 153: minimal-input business create flow alignment and handoff.
  ensureContains(createFile, "Business launch setup (minimal input)", "business minimal-input section heading");
  ensureContains(createFile, "Target audience / lead source", "business target audience input");
  ensureContains(createFile, "Next: launch workspace handoff", "create-to-launch handoff panel");

  // Step 154: adjacent-surface consistency.
  ensureContains(detailFile, "Launch readiness cards (v1.5)", "campaign detail v1.5 readiness heading");
  ensureContains(workspaceHomeFile, "How this workspace works (v1.5 readiness model)", "workspace-home v1.5 guidance heading");

  // Step 155: rollout + governance docs.
  ensureContains(docsWorkspace, "Group 4 v1.5 launch-workspace UX rollout and governance", "group4 rollout section in workspace governance doc");
  ensureContains(docsWorkspace, "Compatibility with grouped launch-check API contract", "group4 compatibility guidance");
  ensureContains(docsChecklist, "Group 4 v1.5 launch-workspace UX validation checks", "group4 checklist section");

  // Script wiring for group4 verification set.
  [
    "step150:required-optional-visual-hierarchy-and-fixed-required-card-model",
    "step151:per-card-reason-next-action-and-expandable-evidence-summarization",
    "step152:campaign-type-based-optional-section-visibility-and-promotion-clarity",
    "step153:minimal-input-campaign-create-to-launch-flow-alignment-for-v15",
    "step154:campaign-detail-and-workspace-home-consistency-for-v15-readiness-cards",
    "step155:group4-launch-workspace-ux-rollout-validation-and-governance",
    "verify:step150-required-optional-visual-hierarchy-and-fixed-required-card-model",
    "verify:step151-per-card-reason-next-action-and-expandable-evidence-summarization",
    "verify:step152-campaign-type-based-optional-section-visibility-and-promotion-clarity",
    "verify:step153-minimal-input-campaign-create-to-launch-flow-alignment-for-v15",
    "verify:step154-campaign-detail-and-workspace-home-consistency-for-v15-readiness-cards",
    "verify:step155-group4-launch-workspace-ux-rollout-validation-and-governance"
  ].forEach((needle) => ensureContains(packageJson, needle, `script wiring: ${needle}`));

  console.log("verify-step-155-group4-launch-workspace-ux-rollout-validation-and-governance:ok", {
    verified: [workspaceFile, createFile, detailFile, workspaceHomeFile, docsWorkspace, docsChecklist, packageJson]
  });
}

main();

