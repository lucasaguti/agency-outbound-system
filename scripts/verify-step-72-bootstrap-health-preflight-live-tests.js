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
  const startup = "scripts/step72-runtime-startup-smoke.js";
  const health = "scripts/step72-runtime-health-truth-smoke.js";
  const preflight = "scripts/step72-runtime-preflight-smoke.js";
  [startup, health, preflight].forEach(ensureExists);

  ensureContains(startup, "RUNTIME72-BOOTSTRAP-001", "bootstrap check id");
  ensureContains(startup, "health-public.json", "startup raw public health evidence");
  ensureContains(startup, "health-system.json", "startup raw system health evidence");
  ensureContains(startup, "severity: \"Critical\"", "startup blocking severity");

  ensureContains(health, "RUNTIME72-HEALTH-003", "health parity check id");
  ensureContains(health, "/health", "public health endpoint assertion");
  ensureContains(health, "/system/health", "system health endpoint assertion");
  ensureContains(health, "health-parity.json", "health parity evidence");
  ensureContains(health, "severity: \"Critical\"", "health blocking severity");

  ensureContains(preflight, "RUNTIME72-PREFLIGHT-003", "preflight freshness check id");
  ensureContains(preflight, "STEP72_PREFLIGHT_FRESHNESS_THRESHOLD_MINUTES", "env freshness threshold");
  ensureContains(preflight, "preflight-freshness.json", "preflight freshness evidence");
  ensureContains(preflight, "preflight-detail.json", "preflight detail evidence");
  ensureContains(preflight, "severity: \"Critical\"", "preflight blocking severity");

  ensureContains("docs/operations/runtime-validation-matrix.md", "step72:runtime-startup-smoke", "matrix startup step72 command");
  ensureContains("docs/operations/runtime-validation-matrix.md", "step72:runtime-health-truth-smoke", "matrix health step72 command");
  ensureContains("docs/operations/runtime-validation-matrix.md", "step72:runtime-preflight-smoke", "matrix preflight step72 command");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME72-BOOTSTRAP-001", "matrix bootstrap check");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME72-HEALTH-003", "matrix health check");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME72-PREFLIGHT-003", "matrix preflight check");

  ensureContains("package.json", "step72:runtime-startup-smoke", "step72 startup script wiring");
  ensureContains("package.json", "step72:runtime-health-truth-smoke", "step72 health script wiring");
  ensureContains("package.json", "step72:runtime-preflight-smoke", "step72 preflight script wiring");
  ensureContains("package.json", "verify:step72-bootstrap-health-preflight-live-tests", "step72 verify wiring");

  console.log("verify-step-72-bootstrap-health-preflight-live-tests:ok", {
    verified: [startup, health, preflight, "docs/operations/runtime-validation-matrix.md", "package.json"]
  });
}

main();

