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

function ensureNotContains(file, needle, label) {
  const text = fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
  if (text.includes(needle)) {
    throw new Error(`Unexpected ${label} in ${file}`);
  }
}

function main() {
  const workspace = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const detail = "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx";
  const packageJson = "package.json";

  [workspace, detail, packageJson].forEach(ensureExists);

  ensureContains(workspace, "readiness-command-center", "readiness command center section id");
  ensureContains(workspace, "Readiness command center", "command center heading");
  ensureContains(workspace, "Current status:", "lifecycle status display");
  ensureContains(workspace, "Next recommended action:", "next action guidance line");
  ensureContains(workspace, "Launch blockers", "blocker summary subsection");
  ensureContains(workspace, "Most recent launch-check results (current session)", "launch-check results subsection");
  ensureContains(workspace, "key:", "launch-check key rendering");
  ensureContains(workspace, "Move to awaiting checks", "awaiting checks command center action");
  ensureContains(workspace, "Run launch checks", "run checks command center action");
  ensureContains(workspace, "Approve campaign", "approve command center action");
  ensureContains(workspace, "Activate campaign", "activate command center action");
  ensureContains(workspace, "pause, complete", "strict-scope notice for out-of-scope actions");

  ensureNotContains(workspace, ">Pause campaign<", "pause action button in launch workspace");
  ensureNotContains(workspace, ">Complete campaign<", "complete action button in launch workspace");

  ensureContains(detail, "Pause campaign", "pause action retained in campaign detail");
  ensureContains(detail, "Complete campaign", "complete action retained in campaign detail");

  ensureContains(
    packageJson,
    "step116:campaign-launch-readiness-command-center-and-lifecycle-action-consolidation",
    "step116 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step116-campaign-launch-readiness-command-center-and-lifecycle-action-consolidation",
    "verify step116 script wiring"
  );

  console.log("verify-step-116-campaign-launch-readiness-command-center-and-lifecycle-action-consolidation:ok", {
    verified: [workspace, detail, packageJson]
  });
}

main();

