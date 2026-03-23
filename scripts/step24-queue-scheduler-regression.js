/* eslint-disable no-console */

const { runNodeScript } = require("../tests/e2e/_shared/exec");

async function main() {
  const runLabel = process.env.STEP24_RUN_LABEL ?? `step24-${Date.now()}`;
  process.env.STEP24_RUN_LABEL = runLabel;

  const gates = [];

  try {
    await runNodeScript("tests/e2e/happy-path/weekly-report-generation.js", { STEP24_RUN_LABEL: runLabel });
    gates.push({ gate: "weekly-report-generation", passed: true });
  } catch (error) {
    gates.push({ gate: "weekly-report-generation", passed: false, error: error instanceof Error ? error.message : String(error) });
  }

  try {
    await runNodeScript("tests/e2e/happy-path/sequence-enrollment.js", { STEP24_RUN_LABEL: runLabel });
    gates.push({ gate: "sequence-enrollment-worker-processing", passed: true });
  } catch (error) {
    gates.push({
      gate: "sequence-enrollment-worker-processing",
      passed: false,
      error: error instanceof Error ? error.message : String(error)
    });
  }

  const failed = gates.filter((gate) => !gate.passed);
  if (failed.length > 0) {
    throw new Error(`Blocking queue/scheduler gates failed: ${JSON.stringify(failed)}`);
  }

  console.log("step24-queue-scheduler-regression:ok", {
    runLabel,
    gates
  });
}

main().catch((error) => {
  console.error("step24-queue-scheduler-regression:failed", error);
  process.exitCode = 1;
});

