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
  const step75Runtime = "scripts/step75-runtime-weekly-report-smoke.js";
  const step75Replay = "scripts/step75-weekly-report-replay-smoke.js";
  const step74RuntimeAlias = "scripts/step74-runtime-weekly-report-smoke.js";
  const step74ReplayAlias = "scripts/step74-weekly-report-replay-smoke.js";
  const storageHelper = "scripts/runtime/object-storage-smoke.js";

  [step75Runtime, step75Replay, step74RuntimeAlias, step74ReplayAlias, storageHelper].forEach(ensureExists);

  ensureContains(step75Runtime, "RUNTIME75-STORAGE-001", "step75 storage check id");
  ensureContains(step75Runtime, "RUNTIME75-REPORT-001", "step75 async report check id");
  ensureContains(step75Runtime, "RUNTIME75-REPORT-002", "step75 artifact retrieval check id");
  ensureContains(step75Runtime, "/reports/internal/weekly/process", "internal weekly process endpoint");
  ensureContains(step75Runtime, "weekly-report-runtime-timeline.json", "runtime timeline evidence");
  ensureContains(step75Runtime, "client-report-visibility.json", "client visibility evidence");

  ensureContains(step75Replay, "RUNTIME75-REPLAY-001", "step75 replay stability check id");
  ensureContains(step75Replay, "RUNTIME75-REPLAY-002", "step75 replay artifact check id");
  ensureContains(step75Replay, "reports.weekly_report.duplicate_skipped", "replay duplicate-skipped event assertion");
  ensureContains(step75Replay, "weekly-report-replay-runtime-events.json", "replay runtime evidence");

  ensureContains(step74RuntimeAlias, "./step75-runtime-weekly-report-smoke.js", "step74 runtime alias delegation");
  ensureContains(step74ReplayAlias, "./step75-weekly-report-replay-smoke.js", "step74 replay alias delegation");

  ensureContains(storageHelper, "assertObjectStorageHealthy", "storage helper assertion function");
  ensureContains(storageHelper, "object_storage_unreachable", "object storage reason-code guard");

  ensureContains("docs/operations/runtime-validation-matrix.md", "step75:runtime-weekly-report-smoke", "step75 runtime command in docs");
  ensureContains("docs/operations/runtime-validation-matrix.md", "step75:weekly-report-replay-smoke", "step75 replay command in docs");
  ensureContains("docs/operations/runtime-validation-matrix.md", "step74:runtime-weekly-report-smoke", "step74 runtime alias in docs");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME75-STORAGE-001", "step75 storage matrix row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME75-REPLAY-002", "step75 replay artifact row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "Blocking", "blocking classification mention");

  ensureContains("package.json", "step75:runtime-weekly-report-smoke", "step75 runtime script wiring");
  ensureContains("package.json", "step75:weekly-report-replay-smoke", "step75 replay script wiring");
  ensureContains("package.json", "step74:runtime-weekly-report-smoke", "step74 runtime alias script wiring");
  ensureContains("package.json", "step74:weekly-report-replay-smoke", "step74 replay alias script wiring");
  ensureContains(
    "package.json",
    "verify:step75-object-storage-weekly-report-and-artifact-persistence-live-tests",
    "step75 verifier wiring"
  );

  console.log("verify-step-75-object-storage-weekly-report-and-artifact-persistence-live-tests:ok", {
    verified: [
      step75Runtime,
      step75Replay,
      step74RuntimeAlias,
      step74ReplayAlias,
      storageHelper,
      "docs/operations/runtime-validation-matrix.md",
      "package.json"
    ]
  });
}

main();

