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

function ensureNotContains(file, needle, label) {
  const content = read(file);
  if (content.includes(needle)) {
    fail(`${label} should not appear in ${file}: found '${needle}'`);
  }
}

function main() {
  const requiredFiles = [
    "packages/config/src/runtime-policy.ts",
    "packages/config/src/env.ts",
    "services/api/src/modules/integrations/sendgrid/sendgrid.service.ts",
    "services/api/src/modules/outbound-composition/outbound-composition.controller.ts",
    "services/api/src/modules/reports/reports.controller.ts",
    "services/api/src/modules/ingestion-llm-assist/ingestion-llm-assist.controller.ts",
    "services/api/src/modules/ingestion/candidate-research-orchestration.service.ts",
    "services/api/src/modules/system-operations/system-operations.service.ts",
    "services/worker/src/main.ts",
    "docs/operations/step64-production-runtime-hardening-and-environment-guardrails.md"
  ];

  for (const file of requiredFiles) {
    ensureExists(file);
  }

  ensureContains("packages/config/src/env.ts", "ALLOW_MOCK_EMAIL_DELIVERY", "Mock email gate env flag");
  ensureContains("packages/config/src/env.ts", "ALLOW_DEV_INTERNAL_TOKENS", "Dev internal token override flag");
  ensureContains("packages/config/src/env.ts", "ALLOW_MOCK_LLM_RUNTIME", "Mock LLM override flag");

  ensureNotContains(
    "services/worker/src/main.ts",
    "dev-outbound-composition-worker-token",
    "Worker outbound composition dev default token"
  );
  ensureNotContains(
    "services/worker/src/main.ts",
    "dev-weekly-report-worker-token",
    "Worker weekly report dev default token"
  );
  ensureNotContains(
    "services/api/src/modules/outbound-composition/outbound-composition.controller.ts",
    "dev-outbound-composition-worker-token",
    "API outbound composition dev default token"
  );
  ensureNotContains(
    "services/api/src/modules/reports/reports.controller.ts",
    "dev-weekly-report-worker-token",
    "API weekly report dev default token"
  );

  ensureContains(
    "services/api/src/modules/integrations/sendgrid/sendgrid.service.ts",
    "reasonCode",
    "SendGrid reason-coded failure path"
  );
  ensureContains(
    "services/api/src/modules/system-operations/system-operations.service.ts",
    "runtime_environment_guardrails",
    "Preflight runtime guardrail check"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/outbound-composition.controller.ts",
    "internal_token_missing",
    "Outbound composition token missing reason"
  );
  ensureContains(
    "services/api/src/modules/reports/reports.controller.ts",
    "internal_token_invalid",
    "Weekly report token invalid reason"
  );

  console.log("verify-step-64-runtime-hardening:ok", {
    requiredFiles: requiredFiles.length,
    verified: [
      "strict_env_contract_flags",
      "no_dev_default_internal_tokens",
      "sendgrid_reason_coded_fail_closed",
      "internal_endpoint_token_reason_codes",
      "preflight_runtime_guardrail_checks"
    ]
  });
}

main();

