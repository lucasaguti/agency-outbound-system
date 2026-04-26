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

  ensureContains(workspaceFile, "const [optionalSectionExpanded, setOptionalSectionExpanded]", "optional section expansion state");
  ensureContains(
    workspaceFile,
    "setOptionalSectionExpanded(asString(detail.campaignType, \"AGENCY\") !== \"BUSINESS\")",
    "campaign-type-based optional visibility default"
  );
  ensureContains(workspaceFile, "const campaignType = asString(campaign?.campaignType, \"AGENCY\")", "campaign type consumer in workspace");
  ensureContains(
    workspaceFile,
    "Optional readiness groups · {campaignType === \"BUSINESS\" ? \"collapsed by default\" : \"visible by default\"}",
    "campaign-type optional visibility label"
  );
  ensureContains(workspaceFile, "Collapse optional", "optional section collapse control");
  ensureContains(workspaceFile, "Expand optional", "optional section expand control");
  ensureContains(workspaceFile, "optionalSectionExpanded ?", "optional section inspectability toggle");
  ensureContains(workspaceFile, "PROMOTED REQUIRED", "promoted optional required clarity label");
  ensureContains(workspaceFile, "Promoted optional contributors:", "promoted contributors surfaced in required cards");

  ensureContains(
    packageJson,
    "step152:campaign-type-based-optional-section-visibility-and-promotion-clarity",
    "step152 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step152-campaign-type-based-optional-section-visibility-and-promotion-clarity",
    "verify:step152 script wiring"
  );

  console.log("verify-step-152-campaign-type-based-optional-section-visibility-and-promotion-clarity:ok", {
    verified: [workspaceFile, packageJson]
  });
}

main();

