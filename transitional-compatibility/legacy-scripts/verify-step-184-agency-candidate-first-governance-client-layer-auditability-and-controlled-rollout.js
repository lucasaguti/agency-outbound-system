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
  const launchPolicy = "services/api/src/modules/campaigns/campaign-launch-policy.ts";
  const envConfig = "packages/config/src/env.ts";
  const envExample = ".env.example";
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const campaignsApi = "apps/web-console/src/features/campaigns/api/campaigns-api.ts";
  const packageJson = "package.json";

  [launchPolicy, envConfig, envExample, campaignsService, campaignsApi, packageJson].forEach(ensureExists);

  ensureContains(
    launchPolicy,
    '"GOVERNED_AGENCY_CANDIDATE_FIRST_LAUNCH"',
    "explicit agency candidate-first policy contract id"
  );
  ensureContains(
    launchPolicy,
    "GOVERNED_AGENCY_CLIENT_LAUNCH",
    "baseline governed agency contract remains present"
  );
  ensureContains(
    launchPolicy,
    "evaluateCandidateFirstAgencyEligibility",
    "agency rollout eligibility evaluator"
  );
  ensureContains(
    launchPolicy,
    "candidateFirstAgencyLaunchEnabled?: boolean",
    "agency candidate-first feature flag input"
  );
  ensureContains(
    launchPolicy,
    'rolloutFlagState: "agency_enabled_global"',
    "agency rollout state semantics"
  );

  ensureContains(envConfig, "CANDIDATE_FIRST_AGENCY_LAUNCH_ENABLED", "agency candidate-first env key");
  ensureContains(envConfig, "CANDIDATE_FIRST_AGENCY_LAUNCH_TENANT_ALLOWLIST", "agency tenant allowlist env key");
  ensureContains(envConfig, "CANDIDATE_FIRST_AGENCY_LAUNCH_CLIENT_ALLOWLIST", "agency client allowlist env key");
  ensureContains(envExample, "CANDIDATE_FIRST_AGENCY_LAUNCH_ENABLED=false", "agency candidate-first env example key");

  ensureContains(
    campaignsService,
    "candidateFirstAgencyLaunchEnabled: this.env.CANDIDATE_FIRST_AGENCY_LAUNCH_ENABLED",
    "campaign service agency rollout wiring"
  );
  ensureContains(campaignsService, "lifecycleAudit", "client-layer immutable lifecycle audit evidence");
  ensureContains(campaignsService, "policyContractId", "policy contract traceability in lifecycle events");
  ensureContains(campaignsService, "leadReadinessAggregation", "lane selection traceability in lifecycle events");

  ensureContains(campaignsApi, '"agency_enabled_global"', "frontend agency rollout state typing");

  ensureContains(
    packageJson,
    "step184:agency-candidate-first-governance-client-layer-auditability-and-controlled-rollout",
    "step184 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step184-agency-candidate-first-governance-client-layer-auditability-and-controlled-rollout",
    "verify step184 script wiring"
  );

  console.log("verify-step-184-agency-candidate-first-governance-client-layer-auditability-and-controlled-rollout:ok", {
    verified: [launchPolicy, envConfig, envExample, campaignsService, campaignsApi, packageJson]
  });
}

main();

