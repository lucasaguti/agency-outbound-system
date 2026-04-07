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
  const step78Smoke = "scripts/step78-web-console-observability-smoke.js";
  const step77Alias = "scripts/step77-web-console-observability-smoke.js";

  [step78Smoke, step77Alias].forEach(ensureExists);

  ensureContains(step78Smoke, "RUNTIME78-AUTH-001", "step78 auth/prereq check id");
  ensureContains(step78Smoke, "RUNTIME78-PARITY-001", "step78 parity check id");
  ensureContains(step78Smoke, "RUNTIME78-DEGRADED-001", "step78 degraded partial-load check id");
  ensureContains(step78Smoke, "RUNTIME78-UI-001", "step78 observability routes check id");
  ensureContains(step78Smoke, "/health", "public health endpoint coverage");
  ensureContains(step78Smoke, "/system/health", "system health endpoint coverage");
  ensureContains(step78Smoke, "/system/preflight/latest", "system preflight latest endpoint coverage");
  ensureContains(step78Smoke, "/admin/system-operations", "admin observability route coverage");
  ensureContains(step78Smoke, "/operator/system-operations", "operator observability route coverage");
  ensureContains(step78Smoke, "observability-parity.json", "parity evidence artifact");
  ensureContains(step78Smoke, "degraded-partial-load.json", "degraded evidence artifact");
  ensureContains(step78Smoke, "observability-routes.json", "route reachability evidence artifact");
  ensureContains(step78Smoke, "status: \"warning\"", "warning-only degraded behavior when healthy");

  ensureContains(step77Alias, "./step78-web-console-observability-smoke.js", "step77 alias delegation");

  ensureContains(
    "docs/operations/runtime-validation-matrix.md",
    "step78:web-console-observability-smoke",
    "step78 runtime command in docs"
  );
  ensureContains(
    "docs/operations/runtime-validation-matrix.md",
    "step77:web-console-observability-smoke",
    "step77 compatibility alias command in docs"
  );
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME78-PARITY-001", "step78 parity matrix row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME78-UI-001", "step78 route matrix row");
  ensureContains(
    "docs/operations/runtime-validation-matrix.md",
    "non-blocking for backend launch",
    "step78 backend non-blocking policy"
  );
  ensureContains(
    "docs/operations/runtime-validation-matrix.md",
    "blocking for operations UX signoff",
    "step78 ops UX blocking policy"
  );

  ensureContains("package.json", "step78:web-console-observability-smoke", "step78 script wiring");
  ensureContains("package.json", "step77:web-console-observability-smoke", "step77 alias wiring");
  ensureContains(
    "package.json",
    "verify:step78-ui-observability-degraded-partial-load-and-reason-code-contract-live-tests",
    "step78 verifier wiring"
  );

  console.log("verify-step-78-ui-observability-degraded-partial-load-and-reason-code-contract-live-tests:ok", {
    verified: [step78Smoke, step77Alias, "docs/operations/runtime-validation-matrix.md", "package.json"]
  });
}

main();

