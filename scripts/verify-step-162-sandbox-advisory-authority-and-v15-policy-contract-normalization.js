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
  const sandboxServiceFile = "services/api/src/modules/campaign-sandbox/campaign-sandbox.service.ts";
  const campaignsServiceFile = "services/api/src/modules/campaigns/campaigns.service.ts";
  const packageJson = "package.json";

  [sandboxServiceFile, campaignsServiceFile, packageJson].forEach(ensureExists);

  // Sandbox advisory/no-dispatch authority normalization.
  ensureContains(sandboxServiceFile, "const SANDBOX_POLICY_CONTRACT_VERSION = \"sandbox-authority-contract.v1.5\"", "sandbox policy contract version constant");
  ensureContains(sandboxServiceFile, "const authorityContract = this.buildSandboxAuthorityContract(session);", "authority contract derivation during startSession");
  ensureContains(sandboxServiceFile, "supportedCampaignTypes: [\"BUSINESS\", \"AGENCY\"]", "sandbox support for both campaign types");
  ensureContains(sandboxServiceFile, "v15PolicyBoundary: \"sandbox_rehearsal_not_launch_authority\"", "explicit v1.5 sandbox boundary");
  ensureContains(sandboxServiceFile, "noDispatch: true", "no-dispatch sandbox authority contract");
  ensureContains(sandboxServiceFile, "mayNotApproveOrActivateCampaign: true", "sandbox cannot approve/activate");
  ensureContains(sandboxServiceFile, "launchAuthority: {", "launch authority section in sandbox contract");
  ensureContains(sandboxServiceFile, "source: \"live_campaign_lifecycle_only\"", "live lifecycle launch authority source");
  ensureContains(sandboxServiceFile, "requiresRequiredAndPromotedRequiredChecks: true", "required/promoted-required lifecycle gate marker");
  ensureContains(sandboxServiceFile, "authorityContract: input.authorityContract", "materialization summary carries authority contract");
  ensureContains(sandboxServiceFile, "authorityContract,", "session-start payload/dependency context include authority contract");

  // Live launch authority remains explicit in runLaunchChecks payload.
  ensureContains(campaignsServiceFile, "authorityBoundary:", "runLaunchChecks authority boundary payload");
  ensureContains(campaignsServiceFile, "launchAuthority: \"live_campaign_lifecycle_only\"", "live launch authority marker");
  ensureContains(campaignsServiceFile, "sandboxAuthority: \"advisory_only_no_dispatch\"", "sandbox advisory marker in live checks");
  ensureContains(campaignsServiceFile, "sandboxReplacesLiveLifecycle: false", "explicit no sandbox replacement marker");

  // Script wiring.
  ensureContains(packageJson, "step162:sandbox-advisory-authority-and-v15-policy-contract-normalization", "step162 script wiring");
  ensureContains(packageJson, "verify:step162-sandbox-advisory-authority-and-v15-policy-contract-normalization", "verify:step162 script wiring");

  console.log("verify-step-162-sandbox-advisory-authority-and-v15-policy-contract-normalization:ok", {
    verified: [sandboxServiceFile, campaignsServiceFile, packageJson]
  });
}

main();

