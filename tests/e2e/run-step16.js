/* eslint-disable no-console */
const { runNodeScript } = require("./_shared/exec");

const HAPPY_PATH = [
  "tests/e2e/happy-path/client-onboarding.js",
  "tests/e2e/happy-path/sending-identity-readiness.js",
  "tests/e2e/happy-path/campaign-launch-checks.js",
  "tests/e2e/happy-path/contact-qualification.js",
  "tests/e2e/happy-path/sequence-enrollment.js",
  "tests/e2e/happy-path/send-execution.js",
  "tests/e2e/happy-path/outbound-event-webhook-handling.js",
  "tests/e2e/happy-path/inbound-parse-handling.js",
  "tests/e2e/happy-path/reply-stop-and-sla.js",
  "tests/e2e/happy-path/operator-takeover.js",
  "tests/e2e/happy-path/handoff-logging.js",
  "tests/e2e/happy-path/weekly-report-generation.js"
];

const RISK_PATH = [
  "tests/e2e/risk-path/duplicate-enrollment.js",
  "tests/e2e/risk-path/complaint-spike-auto-pause.js",
  "tests/e2e/risk-path/suppression-block.js",
  "tests/e2e/risk-path/freeze-window-protected-edit.js"
];

async function runSuite(name, scripts) {
  console.log(`\n=== Step16 ${name} suite start ===`);
  for (const script of scripts) {
    console.log(`\n--- running ${script}`);
    await runNodeScript(script);
  }
  console.log(`=== Step16 ${name} suite complete ===\n`);
}

async function main() {
  process.env.API_BASE = process.env.API_BASE ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4900/api";
  const runLabel = process.env.STEP16_RUN_LABEL ?? `step16-${Date.now()}`;
  process.env.STEP16_RUN_LABEL = runLabel;

  console.log(`API_BASE=${process.env.API_BASE}`);
  console.log(`STEP16_RUN_LABEL=${runLabel}`);
  await runSuite("happy-path", HAPPY_PATH);
  await runSuite("risk-path", RISK_PATH);
  console.log("Step 16 E2E orchestrator completed successfully.");
}

main().catch((error) => {
  console.error("Step 16 E2E orchestrator failed", error);
  process.exitCode = 1;
});

