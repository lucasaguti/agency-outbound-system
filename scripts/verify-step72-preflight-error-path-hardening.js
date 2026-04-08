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
  const serviceFile = "services/api/src/modules/system-operations/system-operations.service.ts";
  const step72Preflight = "scripts/step72-runtime-preflight-smoke.js";

  [serviceFile, step72Preflight].forEach(ensureExists);

  ensureContains(serviceFile, "async runPreflight(context: TenantRequestContext)", "runPreflight declaration");
  ensureContains(serviceFile, "try {", "runPreflight try block");
  ensureContains(serviceFile, "} catch (error) {", "runPreflight catch block");
  ensureContains(serviceFile, 'status: "failed"', "failed completion status emission");
  ensureContains(serviceFile, "failureDiagnostics", "failure diagnostics payload");
  ensureContains(serviceFile, "safeWritePreflightEvent", "safe preflight event writer");
  ensureContains(serviceFile, "system_preflight_event_write_failed", "safe event-write error log marker");

  ensureContains(step72Preflight, "let preflightRunFailed = false", "dependent-check flag");
  ensureContains(step72Preflight, "preflightRunFailed = true", "flag set when run call fails");
  ensureContains(step72Preflight, "skippedStrictEvaluation", "freshness strict-eval skip marker");
  ensureContains(step72Preflight, "preflight_run_failed", "dependent-skip reason code");
  ensureContains(step72Preflight, "preflight_freshness_dependent_skip", "dependent-skip summary reason code");

  ensureContains(
    "package.json",
    "verify:step72-preflight-error-path-hardening",
    "step72 preflight hardening verifier wiring"
  );

  console.log("verify-step72-preflight-error-path-hardening:ok", {
    verified: [serviceFile, step72Preflight, "package.json"]
  });
}

main();

