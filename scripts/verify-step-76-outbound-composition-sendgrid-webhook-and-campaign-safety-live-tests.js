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
  const step76 = "scripts/step76-sendgrid-webhook-feedback-smoke.js";
  const step75Alias = "scripts/step75-sendgrid-webhook-feedback-smoke.js";
  const sendExecutionE2e = "tests/e2e/happy-path/send-execution.js";
  const step65Verifier = "scripts/verify-step-65-true-llm-composition.js";

  [step76, step75Alias, sendExecutionE2e, step65Verifier].forEach(ensureExists);

  ensureContains(step76, "RUNTIME76-AUTH-001", "step76 auth/prereq check id");
  ensureContains(step76, "RUNTIME76-COMPOSE-001", "step76 composition check id");
  ensureContains(step76, "RUNTIME76-SEND-001", "step76 send check id");
  ensureContains(step76, "RUNTIME76-WEBHOOK-001", "step76 webhook+safety check id");
  ensureContains(step76, "/outbound-composition/preview", "composition preview endpoint coverage");
  ensureContains(step76, "/messages/manual-send", "manual send endpoint coverage");
  ensureContains(step76, "/integrations/sendgrid/event-webhook", "sendgrid webhook ingestion coverage");
  ensureContains(step76, "messages.email_complaint_received", "complaint ledger event assertion");
  ensureContains(step76, "campaigns.campaign_auto_paused", "campaign auto-pause assertion");
  ensureContains(step76, "composition-proof.json", "composition evidence artifact");
  ensureContains(step76, "send-execution.json", "send evidence artifact");
  ensureContains(step76, "webhook-feedback.json", "webhook evidence artifact");
  ensureContains(step76, "ledger-and-safety.json", "safety evidence artifact");

  ensureContains(step75Alias, "./step76-sendgrid-webhook-feedback-smoke.js", "step75 alias delegation to step76 primary");
  ensureContains(sendExecutionE2e, "runNodeScript", "minimal send execution delegator helper usage");
  ensureContains(sendExecutionE2e, "scripts/step76-sendgrid-webhook-feedback-smoke.js", "minimal send execution delegation to step76 smoke");

  ensureContains(step65Verifier, "event-webhook", "step65 verifier includes sendgrid webhook contract proof");
  ensureContains(step65Verifier, "campaigns.campaign_auto_paused", "step65 verifier includes campaign safety signal proof");

  ensureContains("docs/operations/runtime-validation-matrix.md", "step76:sendgrid-webhook-feedback-smoke", "step76 command in docs");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME76-WEBHOOK-001", "step76 webhook matrix row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "Blocking", "blocking classification mention");

  ensureContains("package.json", "step76:sendgrid-webhook-feedback-smoke", "step76 script wiring");
  ensureContains("package.json", "step75:sendgrid-webhook-feedback-smoke", "step75 alias script wiring");
  ensureContains(
    "package.json",
    "verify:step76-outbound-composition-sendgrid-webhook-and-campaign-safety-live-tests",
    "step76 verifier wiring"
  );

  console.log("verify-step-76-outbound-composition-sendgrid-webhook-and-campaign-safety-live-tests:ok", {
    verified: [
      step76,
      step75Alias,
      sendExecutionE2e,
      step65Verifier,
      "docs/operations/runtime-validation-matrix.md",
      "package.json"
    ]
  });
}

main();

