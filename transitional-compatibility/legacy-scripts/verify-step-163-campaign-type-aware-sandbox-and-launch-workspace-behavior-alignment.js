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

  ensureContains(workspaceFile, "const isBusinessCampaign = campaignType === \"BUSINESS\"", "campaign-type branch for sandbox behavior");
  ensureContains(workspaceFile, "const sandboxCreateLabel = isBusinessCampaign ? \"Create quick rehearsal session\" : \"Create governance rehearsal session\"", "campaign-type-aware sandbox create label");
  ensureContains(workspaceFile, "const sandboxStartLabel = isBusinessCampaign ? \"Start quick sandbox run\" : \"Start governance sandbox run\"", "campaign-type-aware sandbox start label");
  ensureContains(workspaceFile, "const sandboxGuidanceTitle = isBusinessCampaign", "campaign-type-aware sandbox guidance title");
  ensureContains(workspaceFile, "BUSINESS sandbox guidance", "business sandbox guidance copy");
  ensureContains(workspaceFile, "AGENCY sandbox guidance", "agency sandbox guidance copy");
  ensureContains(workspaceFile, "advisory/no-dispatch for both BUSINESS and AGENCY campaigns", "shared authority boundary copy");
  ensureContains(workspaceFile, "Suggested: {sandboxStartReasonSuggestion}", "campaign-type-aware start reason suggestion");
  ensureContains(workspaceFile, "sandboxMutating ? \"Creating…\" : sandboxCreateLabel", "create button uses campaign-type-aware label");
  ensureContains(workspaceFile, "sandboxMutating ? \"Starting…\" : sandboxStartLabel", "start button uses campaign-type-aware label");

  ensureContains(packageJson, "step163:campaign-type-aware-sandbox-and-launch-workspace-behavior-alignment", "step163 script wiring");
  ensureContains(packageJson, "verify:step163-campaign-type-aware-sandbox-and-launch-workspace-behavior-alignment", "verify:step163 script wiring");

  console.log("verify-step-163-campaign-type-aware-sandbox-and-launch-workspace-behavior-alignment:ok", {
    verified: [workspaceFile, packageJson]
  });
}

main();

