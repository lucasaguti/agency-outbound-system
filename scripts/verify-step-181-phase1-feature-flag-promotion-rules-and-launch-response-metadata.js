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
  const envConfig = "packages/config/src/env.ts";
  const envExample = ".env.example";
  const launchPolicy = "services/api/src/modules/campaigns/campaign-launch-policy.ts";
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const campaignsApi = "apps/web-console/src/features/campaigns/api/campaigns-api.ts";
  const packageJson = "package.json";

  [envConfig, envExample, launchPolicy, campaignsService, campaignsApi, packageJson].forEach(ensureExists);

  ensureContains(envConfig, "CANDIDATE_FIRST_BUSINESS_LAUNCH_ENABLED", "candidate-first feature flag env key");
  ensureContains(envConfig, "CANDIDATE_FIRST_BUSINESS_LAUNCH_TENANT_ALLOWLIST", "candidate-first tenant allowlist env key");
  ensureContains(envConfig, "CANDIDATE_FIRST_BUSINESS_LAUNCH_CLIENT_ALLOWLIST", "candidate-first client allowlist env key");

  ensureContains(envExample, "CANDIDATE_FIRST_BUSINESS_LAUNCH_ENABLED=false", "candidate-first feature flag env example");

  ensureContains(launchPolicy, "candidateFirstBusinessLaunchEnabled?: boolean", "resolver feature-flag input");
  ensureContains(launchPolicy, "candidateFirstBusinessTenantAllowlist?: string[]", "resolver tenant allowlist input");
  ensureContains(launchPolicy, "candidateFirstBusinessClientAllowlist?: string[]", "resolver client allowlist input");
  ensureContains(launchPolicy, "evaluateCandidateFirstEligibility", "candidate-first eligibility evaluator");
  ensureContains(launchPolicy, 'rolloutFlagState: "blocked_non_business"', "business-only rollout guard");
  ensureContains(launchPolicy, 'return "CANDIDATE_FIRST_BUSINESS_LAUNCH"', "candidate-first contract selection");
  ensureContains(launchPolicy, "leadReadinessMode", "lead-readiness mode resolution field");
  ensureContains(launchPolicy, "observabilityTags", "policy observability tags field");

  ensureContains(campaignsService, "candidateFirstBusinessLaunchEnabled: this.env.CANDIDATE_FIRST_BUSINESS_LAUNCH_ENABLED", "campaign service feature-flag wiring");
  ensureContains(campaignsService, "leadReadinessMode: policyResolution.leadReadinessMode", "launch response lead-readiness metadata");
  ensureContains(campaignsService, "candidateFirstEligible: policyResolution.candidateFirstEligible", "launch response candidate-first eligibility metadata");
  ensureContains(campaignsService, "rolloutFlagState: policyResolution.rolloutFlagState", "launch response rollout flag state metadata");
  ensureContains(campaignsService, "rolloutObservabilityTags: policyResolution.observabilityTags", "launch response rollout observability tags");

  ensureContains(campaignsApi, "rolloutFlagState?: \"disabled\" | \"enabled_global\" | \"enabled_allowlist\" | \"blocked_non_business\" | \"blocked_allowlist\";", "frontend rollout flag typing");

  ensureContains(packageJson, "step181:phase1-feature-flag-promotion-rules-and-launch-response-metadata", "step181 script wiring");
  ensureContains(packageJson, "verify:step181-phase1-feature-flag-promotion-rules-and-launch-response-metadata", "verify step181 script wiring");

  console.log("verify-step-181-phase1-feature-flag-promotion-rules-and-launch-response-metadata:ok", {
    verified: [envConfig, envExample, launchPolicy, campaignsService, campaignsApi, packageJson]
  });
}

main();

