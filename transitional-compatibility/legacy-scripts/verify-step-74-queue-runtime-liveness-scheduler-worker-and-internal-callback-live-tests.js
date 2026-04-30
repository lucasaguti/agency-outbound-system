/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

function ensureExists(file) {
  if (!fs.existsSync(path.resolve(process.cwd(), file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const text = fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
  if (!text.includes(needle)) {
    throw new Error(`Expected ${label} in ${file}`);
  }
}

function main() {
  const liveness = "scripts/step74-runtime-liveness-regression.js";
  const queue = "scripts/step74-queue-scheduler-regression.js";
  const callback = "scripts/step74-worker-internal-callback-smoke.js";

  [liveness, queue, callback].forEach(ensureExists);

  ensureContains(liveness, "RUNTIME74-LIVENESS-001", "runtime heartbeat check id");
  ensureContains(liveness, "RUNTIME74-LIVENESS-002", "queue threshold check id");
  ensureContains(liveness, "runtime-heartbeats.json", "heartbeat evidence artifact");
  ensureContains(liveness, "queue-thresholds.json", "queue threshold evidence artifact");
  ensureContains(liveness, "severity: \"Critical\"", "blocking severity in liveness script");

  ensureContains(queue, "RUNTIME74-QUEUE-001", "queue auth check id");
  ensureContains(queue, "RUNTIME74-QUEUE-002", "queue trigger check id");
  ensureContains(queue, "RUNTIME74-QUEUE-003", "queue observational check id");
  ensureContains(queue, "/system/preflight/run", "preflight trigger endpoint coverage");
  ensureContains(queue, "queue-movement-observations.json", "queue movement evidence artifact");
  ensureContains(queue, "severity: \"Warning\"", "observational non-blocking severity");

  ensureContains(callback, "RUNTIME74-CALLBACK-001", "composition callback auth check id");
  ensureContains(callback, "RUNTIME74-CALLBACK-002", "weekly callback auth check id");
  ensureContains(callback, "RUNTIME74-CALLBACK-003", "assist callback auth check id");
  ensureContains(callback, "/outbound-composition/process", "composition callback endpoint coverage");
  ensureContains(callback, "/reports/internal/weekly/process", "weekly callback endpoint coverage");
  ensureContains(callback, "/ingestion-llm-assist/executions/", "assist callback endpoint coverage");
  ensureContains(callback, "internal-callback-auth-matrix.json", "callback auth matrix evidence");
  ensureContains(callback, "expected 401/403", "negative auth assertion");

  ensureContains("docs/operations/runtime-validation-matrix.md", "step74:runtime-liveness-regression", "step74 liveness command in docs");
  ensureContains("docs/operations/runtime-validation-matrix.md", "step74:queue-scheduler-regression", "step74 queue command in docs");
  ensureContains("docs/operations/runtime-validation-matrix.md", "step74:worker-internal-callback-smoke", "step74 callback command in docs");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME74-LIVENESS-001", "step74 liveness matrix row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME74-CALLBACK-003", "step74 callback matrix row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "Non-blocking", "observational non-blocking classification in docs");

  ensureContains("package.json", "step74:runtime-liveness-regression", "step74 liveness script wiring");
  ensureContains("package.json", "step74:queue-scheduler-regression", "step74 queue script wiring");
  ensureContains("package.json", "step74:worker-internal-callback-smoke", "step74 callback script wiring");
  ensureContains(
    "package.json",
    "verify:step74-queue-runtime-liveness-scheduler-worker-and-internal-callback-live-tests",
    "step74 verifier wiring"
  );

  console.log("verify-step-74-queue-runtime-liveness-scheduler-worker-and-internal-callback-live-tests:ok", {
    verified: [liveness, queue, callback, "docs/operations/runtime-validation-matrix.md", "package.json"]
  });
}

main();

