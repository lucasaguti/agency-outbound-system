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

function ensureAppearsBefore(file, earlierNeedle, laterNeedle, label) {
  const text = read(file);
  const earlier = text.indexOf(earlierNeedle);
  const later = text.indexOf(laterNeedle);
  if (earlier === -1 || later === -1 || earlier >= later) {
    throw new Error(`Expected ${label} ordering in ${file}`);
  }
}

function main() {
  const serviceFile = "services/api/src/modules/lead-materialization/lead-materialization.service.ts";
  const moduleFile = "services/api/src/modules/lead-materialization/lead-materialization.module.ts";
  const sandboxServiceFile = "services/api/src/modules/campaign-sandbox/campaign-sandbox.service.ts";
  const sandboxModuleFile = "services/api/src/modules/campaign-sandbox/campaign-sandbox.module.ts";
  const schemaFile = "packages/db/prisma/schema.prisma";
  const migrationFile =
    "packages/db/prisma/migrations/20260423232000_step127_lead_materialization_service_policy_and_execution_substrate_foundation/migration.sql";
  const envFile = ".env.example";
  const handoffFile = "services/api/src/modules/ingestion/candidate-outbound-handoff.service.ts";
  const packageJson = "package.json";

  [
    serviceFile,
    moduleFile,
    sandboxServiceFile,
    sandboxModuleFile,
    schemaFile,
    migrationFile,
    envFile,
    handoffFile,
    packageJson
  ].forEach(ensureExists);

  ensureContains(serviceFile, "class LeadMaterializationService", "lead materialization service class");
  ensureContains(serviceFile, "materializeForExecution", "materialization primary method");
  ensureContains(serviceFile, "LeadMaterializationPolicy", "materialization policy object");
  ensureContains(serviceFile, "LeadMaterializationPolicySnapshot", "materialization policy snapshot object");
  ensureContains(serviceFile, "LeadMaterializationDecision", "materialization decision object");
  ensureContains(serviceFile, "type LeadMaterializationSurface = \"SANDBOX\" | \"LIVE_LAUNCH\"", "surface contract");
  ensureContains(serviceFile, "allowProjectedLeads", "hybrid sandbox projected-lead decision");

  ensureContains(moduleFile, "LeadMaterializationService", "lead materialization module provider/export");
  ensureContains(sandboxModuleFile, "LeadMaterializationModule", "sandbox module dependency import");
  ensureContains(sandboxServiceFile, "leadMaterializationService", "sandbox integration dependency");
  ensureContains(sandboxServiceFile, "materializeForExecution", "pre-execution materialization call");
  ensureContains(sandboxServiceFile, "PROJECTED_MATERIALIZED", "projected sandbox source type");
  ensureAppearsBefore(
    sandboxServiceFile,
    "materializeForExecution",
    "Sandbox session start requires at least one prepared lead",
    "materialization before no-contact hard stop"
  );

  ensureContains(schemaFile, "enum LeadMaterializationSurface", "lead materialization surface enum");
  ensureContains(schemaFile, "enum LeadMaterializationRunStatus", "lead materialization status enum");
  ensureContains(schemaFile, "model LeadMaterializationRun", "lead materialization run model");
  ensureContains(schemaFile, "model LeadMaterializationRunItem", "lead materialization run item model");

  ensureContains(migrationFile, "CREATE TABLE IF NOT EXISTS \"LeadMaterializationRun\"", "run table migration");
  ensureContains(migrationFile, "CREATE TABLE IF NOT EXISTS \"LeadMaterializationRunItem\"", "run item table migration");

  ensureContains(envFile, "AUTO_MATERIALIZATION_ENABLED=true", "materialization enable env");
  ensureContains(envFile, "AUTO_MATERIALIZATION_ALLOWED_SURFACES=SANDBOX,LIVE_LAUNCH", "allowed surfaces env");
  ensureContains(envFile, "MAX_MATERIALIZED_LEADS_PER_RUN=150", "max leads env");
  ensureContains(envFile, "MIN_SENDABILITY_SCORE=0.70", "sendability threshold env");
  ensureContains(envFile, "MIN_CONFIDENCE_SCORE=0.65", "confidence threshold env");
  ensureContains(envFile, "REQUIRE_HUMAN_REVIEW_ABOVE_RISK_THRESHOLD=true", "human-review toggle env");

  ensureContains(handoffFile, "missing_canonical_contact", "canonical outbound guard remains intact");

  ensureContains(
    packageJson,
    "step127:lead-materialization-service-policy-and-execution-substrate-foundation",
    "step127 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step127-lead-materialization-service-policy-and-execution-substrate-foundation",
    "verify:step127 script wiring"
  );

  console.log("verify-step-127-lead-materialization-service-policy-and-execution-substrate-foundation:ok", {
    verified: [
      serviceFile,
      moduleFile,
      sandboxServiceFile,
      sandboxModuleFile,
      schemaFile,
      migrationFile,
      envFile,
      handoffFile,
      packageJson
    ]
  });
}

main();

