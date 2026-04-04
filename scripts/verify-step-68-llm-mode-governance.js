/* eslint-disable no-console */

const fs = require("node:fs");
const path = require("node:path");

const ROOT = process.cwd();

function fail(message) {
  throw new Error(message);
}

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), "utf8");
}

function ensureExists(file) {
  if (!fs.existsSync(path.join(ROOT, file))) {
    fail(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const content = read(file);
  if (!content.includes(needle)) {
    fail(`${label} missing in ${file}: expected '${needle}'`);
  }
}

function main() {
  const requiredFiles = [
    "services/api/src/modules/llm-governance/llm-mode-policy.ts",
    "plans/step68-llm-mode-governance.md",
    "scripts/verify-step-68-llm-mode-governance.js"
  ];
  for (const file of requiredFiles) {
    ensureExists(file);
  }

  ensureContains(
    "services/api/src/modules/system-operations/system-operations.service.ts",
    "evaluateLlmModePolicy",
    "System operations policy helper usage"
  );
  ensureContains(
    "services/api/src/modules/system-operations/system-operations.service.ts",
    "productionLiveCompliant",
    "System operations production-live readiness exposure"
  );
  ensureContains(
    "services/api/src/modules/campaigns/campaigns.service.ts",
    "LLM mode policy violation",
    "Campaign launch check policy diagnostics"
  );
  ensureContains(
    "services/api/src/modules/llm-control-plane/llm-control-plane.service.ts",
    "policy:",
    "Control plane effective policy payload"
  );
  ensureContains(
    "apps/web-console/src/features/system-operations/system-operations-screen.tsx",
    "LLM mode policy posture",
    "Web console policy posture section"
  );
  ensureContains(
    "apps/web-console/src/features/llm-control-plane/llm-control-plane-screen.tsx",
    "Production-live compliant",
    "Web console control plane policy labeling"
  );

  console.log("verify-step-68-llm-mode-governance:ok", {
    requiredFiles,
    verified: [
      "policy_helper_present",
      "readiness_split_exposed",
      "campaign_checks_reference_policy",
      "control_plane_policy_exposed",
      "system_ops_ui_labeling",
      "llm_control_plane_ui_labeling"
    ]
  });
}

main();

