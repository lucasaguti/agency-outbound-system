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
  const checklist = "docs/operations/campaign-launch-checklist.md";
  const workspaceGovernance = "docs/operations/campaign-launch-workspace-rollout-and-governance.md";
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const workspaceUi = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const packageJson = "package.json";

  [checklist, workspaceGovernance, campaignsService, workspaceUi, packageJson].forEach(ensureExists);

  ensureContains(checklist, "leadReadinessPriority", "checklist lane-aware policy metadata guidance");
  ensureContains(
    checklist,
    "Candidate-lane independence from canonical materialization is allowed for readiness evaluation",
    "checklist continuity guardrail clarification"
  );
  ensureContains(
    checklist,
    "Canonical lead failures may still appear as secondary diagnostics evidence",
    "checklist secondary canonical diagnostics guidance"
  );

  ensureContains(workspaceGovernance, "Lane-aware required lead-card interpretation", "governance lane-aware lead-card section");
  ensureContains(
    workspaceGovernance,
    "treatment is `hide_from_required`",
    "governance hide-from-required interpretation guidance"
  );
  ensureContains(
    workspaceGovernance,
    "downstream_execution_continuity_ready",
    "governance continuity authority marker"
  );

  ensureContains(
    campaignsService,
    "const hideCanonicalFromRequired =",
    "backend required-group canonical treatment strategy marker"
  );
  ensureContains(
    campaignsService,
    "canonicalCheckTreatmentWhenCandidateSelected === \"hide_from_required\"",
    "backend hide_from_required condition"
  );

  ensureContains(workspaceUi, "Secondary canonical diagnostics (auditability)", "UI secondary canonical diagnostics evidence rendering");
  ensureContains(workspaceUi, "leadSelectedLane === \"candidate\"", "UI candidate-selected lane primary guidance switch");
  ensureContains(
    workspaceUi,
    "Neither canonical nor candidate lane currently satisfies required lead readiness.",
    "UI dual-lane failure combined guidance"
  );

  ensureContains(
    packageJson,
    "step191:lane-aware-readiness-docs-verification-and-runtime-governance-updates",
    "step191 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step191-lane-aware-readiness-docs-verification-and-runtime-governance-updates",
    "verify step191 script wiring"
  );

  console.log("verify-step-191-lane-aware-readiness-docs-verification-and-runtime-governance-updates:ok", {
    verified: [checklist, workspaceGovernance, campaignsService, workspaceUi, packageJson]
  });
}

main();

