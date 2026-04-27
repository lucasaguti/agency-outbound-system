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
  const compositionProviderContract = "services/api/src/modules/outbound-composition/composition-provider.ts";
  const openAiProvider = "services/api/src/modules/outbound-composition/openai-outbound-composition-provider.service.ts";
  const llmComposer = "services/api/src/modules/outbound-composition/llm-outbound-composer.service.ts";
  const candidateComposition = "services/api/src/modules/outbound-composition/candidate-composition.service.ts";
  const packageJson = "package.json";

  [envConfig, envExample, compositionProviderContract, openAiProvider, llmComposer, candidateComposition, packageJson].forEach(
    ensureExists
  );

  ensureContains(envConfig, 'LLM_COMPOSITION_PRIMARY_MODEL: z.string().min(1).default("gpt-5.4-mini")', "composition lane model key");
  ensureContains(envExample, "LLM_COMPOSITION_PRIMARY_MODEL=gpt-5.4-mini", "composition lane model default");

  ensureContains(openAiProvider, "const lanePrimary = this.env.LLM_COMPOSITION_PRIMARY_MODEL?.trim()", "composition lane primary selection");
  ensureContains(openAiProvider, "if (lanePrimary)", "composition lane primary precedence");
  ensureContains(openAiProvider, "return this.env.LLM_COMPOSITION_PRIMARY_MODEL", "composition routing toggle behavior retained");
  ensureContains(openAiProvider, "providerMode: \"live\"", "live composition path retained");
  ensureContains(openAiProvider, "lane: this.compositionLane", "composition lane marker metadata");
  ensureContains(openAiProvider, 'domain: "outbound_composition"', "composition domain marker metadata");
  ensureContains(openAiProvider, "effectiveModel: model", "effective model logging for live composition");

  ensureContains(candidateComposition, "mode = \"DETERMINISTIC_TEMPLATE\"", "deterministic fallback mode retention");
  ensureContains(candidateComposition, "toFallbackReasonCode", "typed fallback reason mapping retention");
  ensureContains(candidateComposition, "lane: enhanced.providerMetadata?.lane ?? \"COMPOSITION\"", "composition lane metadata in artifact summary");
  ensureContains(candidateComposition, "deterministicFallbackUsed", "deterministic fallback marker in artifact summary");
  ensureContains(candidateComposition, "failureReasonIfLiveFailed", "live failure reason marker in artifact summary");

  ensureContains(llmComposer, "validationStatus: \"valid\"", "structured-output validation retention");
  ensureContains(llmComposer, "effectiveModel", "effective model in composer metadata");

  ensureContains(compositionProviderContract, "effectiveModel?: string", "provider contract effective model field");
  ensureContains(compositionProviderContract, 'lane?: "COMPOSITION"', "provider contract lane field");

  ensureContains(packageJson, "step176:composition-lane-routing-for-gpt-5-4-mini-with-deterministic-fallback-retention", "step176 script wiring");
  ensureContains(
    packageJson,
    "verify:step176-composition-lane-routing-for-gpt-5-4-mini-with-deterministic-fallback-retention",
    "verify:step176 script wiring"
  );

  console.log("verify-step-176-composition-lane-routing-for-gpt-5-4-mini-with-deterministic-fallback-retention:ok", {
    verified: [envConfig, envExample, compositionProviderContract, openAiProvider, llmComposer, candidateComposition, packageJson]
  });
}

main();

