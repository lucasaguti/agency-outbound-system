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
  const createFile = "apps/web-console/src/features/admin/campaigns/campaign-create-screen.tsx";
  const packageJson = "package.json";

  [createFile, packageJson].forEach(ensureExists);

  ensureContains(createFile, "Business launch setup (minimal input)", "business minimal-input section heading");
  ensureContains(createFile, "Target audience / lead source", "business lead-source-focused input");
  ensureContains(createFile, "Message / offer intent", "business message intent input");
  ensureContains(createFile, "Sending identity", "business sending identity control");
  ensureContains(createFile, "Schedule / send rules", "business schedule and send-rules input");
  ensureContains(createFile, "Inspect / Override strategy components (advanced)", "advanced override affordance");
  ensureContains(createFile, "campaignType === \"AGENCY\" ? (", "agency explicit path preserved");
  ensureContains(createFile, "const [createdCampaignId, setCreatedCampaignId]", "post-create handoff campaign id state");
  ensureContains(createFile, "Next: launch workspace handoff", "post-create launch handoff panel");
  ensureContains(createFile, "Open launch workspace", "direct launch workspace handoff link");

  ensureContains(
    packageJson,
    "step153:minimal-input-campaign-create-to-launch-flow-alignment-for-v15",
    "step153 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step153-minimal-input-campaign-create-to-launch-flow-alignment-for-v15",
    "verify:step153 script wiring"
  );

  console.log("verify-step-153-minimal-input-campaign-create-to-launch-flow-alignment-for-v15:ok", {
    verified: [createFile, packageJson]
  });
}

main();

