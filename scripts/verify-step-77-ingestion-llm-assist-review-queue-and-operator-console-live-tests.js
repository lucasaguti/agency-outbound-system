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
  const step77Runtime = "scripts/step77-llm-assist-review-runtime-smoke.js";
  const step77Ui = "scripts/step77-operator-ingestion-console-ui-smoke.js";
  const step76RuntimeAlias = "scripts/step76-llm-assist-review-runtime-smoke.js";
  const step76UiAlias = "scripts/step76-operator-ingestion-console-ui-smoke.js";

  [step77Runtime, step77Ui, step76RuntimeAlias, step76UiAlias].forEach(ensureExists);

  ensureContains(step77Runtime, "RUNTIME77-AUTH-001", "step77 auth/prereq check id");
  ensureContains(step77Runtime, "RUNTIME77-ASSIST-001", "step77 assist queue check id");
  ensureContains(step77Runtime, "RUNTIME77-CALLBACK-001", "step77 callback check id");
  ensureContains(step77Runtime, "RUNTIME77-REVIEW-001", "step77 review queue parity check id");
  ensureContains(step77Runtime, "RUNTIME77-REVIEW-002", "step77 override audit check id");
  ensureContains(step77Runtime, "/ingestion-llm-assist/contact-candidates/", "assist contact candidate endpoint coverage");
  ensureContains(step77Runtime, "/ingestion-llm-assist/executions/", "assist execution endpoint coverage");
  ensureContains(step77Runtime, "contact-candidates/review-queue", "review queue endpoint coverage");
  ensureContains(step77Runtime, "assist-callback-processing.json", "callback evidence artifact");
  ensureContains(step77Runtime, "review-queue-parity.json", "review parity evidence artifact");
  ensureContains(step77Runtime, "review-override-audit.json", "override audit evidence artifact");

  ensureContains(step77Ui, "RUNTIME77-UI-001", "step77 operator console parity check id");
  ensureContains(step77Ui, "RUNTIME77-UI-002", "step77 operator console route check id");
  ensureContains(step77Ui, "/ingestion-llm-assist/contact-candidates/review-queue", "operator console review queue parity endpoint");
  ensureContains(step77Ui, "/ingestion-llm-assist/sendable-summary", "operator console sendable summary endpoint");
  ensureContains(step77Ui, "operator-console-parity.json", "operator parity evidence artifact");
  ensureContains(step77Ui, "operator-console-routes.json", "operator route evidence artifact");

  ensureContains(step76RuntimeAlias, "./step77-llm-assist-review-runtime-smoke.js", "step76 runtime alias delegation");
  ensureContains(step76UiAlias, "./step77-operator-ingestion-console-ui-smoke.js", "step76 UI alias delegation");

  ensureContains("docs/operations/runtime-validation-matrix.md", "step77:llm-assist-review-runtime-smoke", "step77 runtime command in docs");
  ensureContains("docs/operations/runtime-validation-matrix.md", "step77:operator-ingestion-console-ui-smoke", "step77 ui command in docs");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME77-REVIEW-001", "step77 review matrix row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME77-UI-002", "step77 ui matrix row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "Blocking", "blocking classification mention");

  ensureContains("package.json", "step77:llm-assist-review-runtime-smoke", "step77 runtime script wiring");
  ensureContains("package.json", "step77:operator-ingestion-console-ui-smoke", "step77 ui script wiring");
  ensureContains("package.json", "step76:llm-assist-review-runtime-smoke", "step76 runtime alias script wiring");
  ensureContains("package.json", "step76:operator-ingestion-console-ui-smoke", "step76 ui alias script wiring");
  ensureContains(
    "package.json",
    "verify:step77-ingestion-llm-assist-review-queue-and-operator-console-live-tests",
    "step77 verifier wiring"
  );

  console.log("verify-step-77-ingestion-llm-assist-review-queue-and-operator-console-live-tests:ok", {
    verified: [step77Runtime, step77Ui, step76RuntimeAlias, step76UiAlias, "docs/operations/runtime-validation-matrix.md", "package.json"]
  });
}

main();

