/* eslint-disable no-console */

const { runNodeScript } = require("../tests/e2e/_shared/exec");

const GATES = [
  { id: "role-access", script: "scripts/step24-role-access-regression.js", blocking: true },
  { id: "operator-loop", script: "scripts/step24-operator-loop-regression.js", blocking: true },
  { id: "admin-regression", script: "scripts/step24-admin-regression.js", blocking: true },
  { id: "client-regression", script: "scripts/step24-client-regression.js", blocking: true },
  {
    id: "queue-scheduler-both",
    script: "scripts/step24-queue-scheduler-regression.js",
    blocking: true,
    note: "Requires BOTH weekly report generation and sequence-enrollment worker processing"
  }
];

async function main() {
  const runLabel = process.env.STEP24_RUN_LABEL ?? `step24-gate-${Date.now()}`;
  const results = [];

  for (const gate of GATES) {
    const startedAt = new Date().toISOString();
    try {
      await runNodeScript(gate.script, { STEP24_RUN_LABEL: runLabel });
      results.push({
        id: gate.id,
        script: gate.script,
        blocking: gate.blocking,
        note: gate.note,
        passed: true,
        startedAt,
        finishedAt: new Date().toISOString()
      });
    } catch (error) {
      results.push({
        id: gate.id,
        script: gate.script,
        blocking: gate.blocking,
        note: gate.note,
        passed: false,
        error: error instanceof Error ? error.message : String(error),
        startedAt,
        finishedAt: new Date().toISOString()
      });
    }
  }

  const blockingFailures = results.filter((result) => result.blocking && !result.passed);
  const passed = blockingFailures.length === 0;

  console.log("step24-rollout-gate:summary", {
    runLabel,
    passed,
    blockingFailures: blockingFailures.length,
    results
  });

  if (!passed) {
    throw new Error(`Rollout gate failed with ${blockingFailures.length} blocking failure(s)`);
  }
}

main().catch((error) => {
  console.error("step24-rollout-gate:failed", error);
  process.exitCode = 1;
});

