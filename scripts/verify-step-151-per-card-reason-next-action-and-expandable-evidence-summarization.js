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

  ensureContains(workspaceFile, "const reasonByCategory", "per-card reason summarization map");
  ensureContains(workspaceFile, "const nextActionByCategory", "per-card next-action summarization map");
  ensureContains(workspaceFile, "const reason =", "per-card reason resolution logic");
  ensureContains(workspaceFile, "const nextAction =", "per-card next action resolution logic");
  ensureContains(workspaceFile, "promotedOptionalContributors", "promoted-optional contributor extraction");
  ensureContains(workspaceFile, "<strong>Reason:</strong>", "reason rendered in required card");
  ensureContains(workspaceFile, "<strong>Next action:</strong>", "next action rendered in required card");
  ensureContains(workspaceFile, "Promoted optional contributors:", "promoted-optional evidence rendered in card details");
  ensureContains(workspaceFile, "reasonCodes:", "reason-code evidence retained in card details");
  ensureContains(workspaceFile, "<summary>Evidence</summary>", "expandable evidence preserved per required card");

  ensureContains(
    packageJson,
    "step151:per-card-reason-next-action-and-expandable-evidence-summarization",
    "step151 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step151-per-card-reason-next-action-and-expandable-evidence-summarization",
    "verify:step151 script wiring"
  );

  console.log("verify-step-151-per-card-reason-next-action-and-expandable-evidence-summarization:ok", {
    verified: [workspaceFile, packageJson]
  });
}

main();

