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
  const packageJson = "package.json";

  [workspaceFile, packageJson].forEach(ensureExists);

  ensureContains(workspaceFile, "const fixedRequiredCardModel", "fixed required-card model definition");
  ensureContains(workspaceFile, 'label: "Lead Readiness"', "lead readiness fixed card label");
  ensureContains(workspaceFile, 'label: "Message Readiness"', "message readiness fixed card label");
  ensureContains(workspaceFile, 'label: "Delivery Readiness"', "delivery readiness fixed card label");
  ensureContains(workspaceFile, 'label: "Launch Authority Readiness"', "launch authority readiness fixed card label");
  ensureContains(workspaceFile, "const fixedRequiredCards = fixedRequiredCardModel.map", "fixed required-card mapping path");
  ensureContains(workspaceFile, "required card count", "required card summary metadata");
  ensureContains(workspaceFile, "Required readiness (launch-critical)", "required primary section headline");
  ensureContains(workspaceFile, "Optional readiness groups", "optional grouped section headline retained");
  ensureContains(workspaceFile, "background: \"#fff7ed\"", "strong required section prominence treatment");
  ensureContains(workspaceFile, "background: \"#f8fafc\"", "softer optional section treatment");

  ensureContains(
    packageJson,
    "step150:required-optional-visual-hierarchy-and-fixed-required-card-model",
    "step150 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step150-required-optional-visual-hierarchy-and-fixed-required-card-model",
    "verify:step150 script wiring"
  );

  console.log("verify-step-150-required-optional-visual-hierarchy-and-fixed-required-card-model:ok", {
    verified: [workspaceFile, packageJson]
  });
}

main();

