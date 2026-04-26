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
  const assistProviderConfig = "services/api/src/modules/ingestion-llm-assist/llm-provider-config.service.ts";
  const assistOpenAiAdapter = "services/api/src/modules/ingestion-llm-assist/adapters/openai-llm-assist.adapter.ts";
  const assistMockAdapter = "services/api/src/modules/ingestion-llm-assist/adapters/mock-llm-assist.adapter.ts";
  const assistDisabledAdapter = "services/api/src/modules/ingestion-llm-assist/adapters/disabled-llm-assist.adapter.ts";
  const assistService = "services/api/src/modules/ingestion-llm-assist/ingestion-llm-assist.service.ts";
  const packageJson = "package.json";

  [
    envConfig,
    envExample,
    assistProviderConfig,
    assistOpenAiAdapter,
    assistMockAdapter,
    assistDisabledAdapter,
    assistService,
    packageJson
  ].forEach(ensureExists);

  ensureContains(envConfig, 'LLM_ASSIST_PRIMARY_MODEL: z.string().min(1).default("gpt-5.4")', "assist primary model default key");
  ensureContains(envExample, "LLM_ASSIST_PRIMARY_MODEL=gpt-5.4", "assist primary model example value");

  ensureContains(assistProviderConfig, "return this.env.LLM_ASSIST_PRIMARY_MODEL", "assist provider routes to lane primary model");
  ensureContains(assistProviderConfig, 'assistRoutingLane = "ASSIST_RESEARCH"', "assist lane marker constant");

  ensureContains(assistOpenAiAdapter, "const lane = this.providerConfig.laneDefinitions.assist", "openai assist lane metadata");
  ensureContains(assistOpenAiAdapter, 'domain: "assist_research_ingestion"', "openai assist domain metadata");
  ensureContains(assistOpenAiAdapter, 'runtimeContractVersion: "ingestion-llm-assist-v1"', "openai runtime contract metadata");
  ensureContains(assistOpenAiAdapter, "effectiveModel", "openai effective model metadata");

  ensureContains(assistMockAdapter, 'mode: "mock"', "mock adapter preserved");
  ensureContains(assistDisabledAdapter, 'mode: "disabled"', "disabled adapter preserved");
  ensureContains(assistService, "llmAssistGuardrailPolicy", "review guardrail policy preserved");
  ensureContains(assistService, "runOutcome", "evidence-first run outcome capture");
  ensureContains(assistService, "reviewRequired", "evidence-first review-required capture");
  ensureContains(assistService, "effectiveModel", "evidence-first effective-model capture");
  ensureContains(assistService, "lane", "evidence-first lane capture");
  ensureContains(assistService, "runtimeContractVersion", "evidence-first runtime contract capture");

  ensureContains(packageJson, "step175:assist-research-lane-routing-for-gpt-5-4-and-evidence-first-execution", "step175 script wiring");
  ensureContains(
    packageJson,
    "verify:step175-assist-research-lane-routing-for-gpt-5-4-and-evidence-first-execution",
    "verify:step175 script wiring"
  );

  console.log("verify-step-175-assist-research-lane-routing-for-gpt-5-4-and-evidence-first-execution:ok", {
    verified: [
      envConfig,
      envExample,
      assistProviderConfig,
      assistOpenAiAdapter,
      assistMockAdapter,
      assistDisabledAdapter,
      assistService,
      packageJson
    ]
  });
}

main();

