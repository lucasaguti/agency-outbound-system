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
  const bundleScript = "scripts/run-step79-cross-component-runtime-validation.js";
  const summaryScript = "scripts/runtime/build-go-no-go-summary.js";
  const checklistDoc = "docs/operations/runtime-go-no-go-checklist.md";
  const warningOwners = "docs/operations/runtime-go-no-go-warning-owners.json";

  [bundleScript, summaryScript, checklistDoc, warningOwners].forEach(ensureExists);

  ensureContains(bundleScript, "scheduler_worker_db_loop", "scheduler/worker/db domain coverage");
  ensureContains(bundleScript, "storage_persistence_loop", "storage persistence domain coverage");
  ensureContains(bundleScript, "internal_protected_endpoint_loop", "internal protected endpoint domain coverage");
  ensureContains(bundleScript, "send_webhook_safety_loop", "send/webhook/safety domain coverage");
  ensureContains(bundleScript, "ui_api_contract_loop", "ui/api contract domain coverage");
  ensureContains(bundleScript, "bundle-manifest.json", "bundle manifest artifact");
  ensureContains(bundleScript, "build-go-no-go-summary.js", "summary script delegation");

  ensureContains(summaryScript, "warning_owner_or_eta_missing", "warning metadata policy reason code");
  ensureContains(summaryScript, "step79_evidence_bundle_incomplete", "evidence completeness reason code");
  ensureContains(summaryScript, "inline_then_fallback", "inline then fallback metadata mode");
  ensureContains(summaryScript, "runtime-go-no-go-warning-owners.json", "fallback warning owner registry usage");
  ensureContains(summaryScript, "go-no-go-summary.json", "machine-readable output");
  ensureContains(summaryScript, "go-no-go-summary.md", "operator-readable output");

  ensureContains("docs/operations/runtime-validation-matrix.md", "step79:cross-component-runtime-validation", "step79 bundle command in docs");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME79-GONOGO-001", "step79 go/no-go matrix row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME79-GONOGO-002", "step79 warning metadata matrix row");

  ensureContains(checklistDoc, "Go/No-Go policy gates", "checklist policy section");
  ensureContains(checklistDoc, "runtime-go-no-go-warning-owners.json", "checklist fallback registry reference");
  ensureContains(warningOwners, "reasonCodes", "warning owner registry schema");

  ensureContains("package.json", "step79:cross-component-runtime-validation", "step79 bundle script wiring");
  ensureContains("package.json", "step79:go-no-go-summary", "step79 summary script wiring");
  ensureContains(
    "package.json",
    "verify:step79-cross-component-wiring-synergy-and-production-go-no-go-validation",
    "step79 verifier script wiring"
  );

  console.log("verify-step-79-cross-component-wiring-synergy-and-production-go-no-go-validation:ok", {
    verified: [bundleScript, summaryScript, checklistDoc, warningOwners, "docs/operations/runtime-validation-matrix.md", "package.json"]
  });
}

main();

