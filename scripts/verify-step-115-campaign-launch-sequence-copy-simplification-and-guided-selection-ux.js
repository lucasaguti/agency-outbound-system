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
  const workspace = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const packageJson = "package.json";

  [workspace, packageJson].forEach(ensureExists);

  ensureContains(workspace, "Sequence & copy bundle", "sequence and copy bundle section");
  ensureContains(workspace, "Playbook alignment:", "sequence preset playbook-alignment metadata");
  ensureContains(workspace, "Step count:", "sequence preset step-count metadata");
  ensureContains(workspace, "Readiness state:", "guided readiness state label");
  ensureContains(workspace, "Recommended template types:", "recommended template coverage display");
  ensureContains(workspace, "Missing recommended types:", "missing recommended template-type display");
  ensureContains(workspace, "Fallback coverage exists:", "fallback-coverage summary line");
  ensureContains(workspace, "fallback available but incomplete", "strict-ladder fallback warning state");
  ensureContains(workspace, "launch checks still required", "strict-ladder launch-checks state");
  ensureContains(workspace, "Edit selected sequence preset", "quick action to edit selected preset");
  ensureContains(workspace, "Missing recommended template coverage", "guided missing-template coverage copy");

  ensureContains(
    packageJson,
    "step115:campaign-launch-sequence-copy-simplification-and-guided-selection-ux",
    "step115 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step115-campaign-launch-sequence-copy-simplification-and-guided-selection-ux",
    "verify step115 script wiring"
  );

  console.log("verify-step-115-campaign-launch-sequence-copy-simplification-and-guided-selection-ux:ok", {
    verified: [workspace, packageJson]
  });
}

main();

