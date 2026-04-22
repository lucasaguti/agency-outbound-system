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
  const controller = "services/api/src/modules/campaign-sandbox/campaign-sandbox.controller.ts";
  const service = "services/api/src/modules/campaign-sandbox/campaign-sandbox.service.ts";
  const startDto = "services/api/src/modules/campaign-sandbox/dto/start-campaign-sandbox-session.dto.ts";
  const packageJson = "package.json";

  [controller, service, startDto, packageJson].forEach(ensureExists);

  ensureContains(controller, '@Post(":sessionId/start")', "sandbox start endpoint route");
  ensureContains(controller, "startSession(", "sandbox start endpoint handler");

  ensureContains(service, "async startSession(", "sandbox start service entrypoint");
  ensureContains(service, "prepareRuntimeInputs", "sandbox runtime input preparation helper");
  ensureContains(service, "REAL_SAMPLE_LIMIT = 50", "REAL_SAMPLE safety limit");
  ensureContains(service, "MANUAL_SELECTION_LIMIT = 100", "MANUAL_SELECTION safety limit");
  ensureContains(service, "SYNTHETIC_LIMIT = 100", "SYNTHETIC safety limit");
  ensureContains(service, "MIXED_TOTAL_LIMIT = 150", "MIXED total safety limit");
  ensureContains(service, 'artifactType: "sandbox.runtime-input-preparation"', "runtime input preparation artifact");
  ensureContains(service, 'artifactType: "sandbox.clock.evidence"', "clock evidence artifact");
  ensureContains(service, 'artifactType: "sandbox.live-equivalent-timing.evidence"', "live-equivalent timing evidence artifact");
  ensureContains(service, 'eventType: "campaign_sandbox_session_started"', "sandbox start event");
  ensureContains(service, 'queueKey: "sandbox.execution-clock"', "sandbox execution-clock queue state");
  ensureContains(service, "sandboxProjectionOnly", "sandbox-only lead projection marker");

  ensureContains(startDto, "realSampleLimit", "start DTO real sample control");
  ensureContains(startDto, "manualContactIds", "start DTO manual selection control");
  ensureContains(startDto, "syntheticLeads", "start DTO synthetic control");

  ensureContains(
    packageJson,
    "step123:sandbox-execution-clock-lead-source-modes-and-runtime-input-preparation",
    "step123 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step123-sandbox-execution-clock-lead-source-modes-and-runtime-input-preparation",
    "verify:step123 script wiring"
  );

  console.log("verify-step-123-sandbox-execution-clock-lead-source-modes-and-runtime-input-preparation:ok", {
    verified: [controller, service, startDto, packageJson]
  });
}

main();

