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
  const step73 = "scripts/step73-runtime-rbac-smoke.js";
  const step72Alias = "scripts/step72-runtime-rbac-smoke.js";

  ensureExists(step73);
  ensureExists(step72Alias);

  ensureContains(step73, "RUNTIME73-AUTH-001", "step73 auth check id");
  ensureContains(step73, "RUNTIME73-RBAC-001", "step73 protected sysops check id");
  ensureContains(step73, "RUNTIME73-RBAC-002", "step73 admin mutation check id");
  ensureContains(step73, "RUNTIME73-ROUTE-001", "step73 route parity check id");
  ensureContains(step73, "RUNTIME73-ROUTE-002", "step73 middleware route check id");
  ensureContains(step73, "/system/health", "step73 system health endpoint coverage");
  ensureContains(step73, "/system/preflight/run", "step73 preflight run endpoint coverage");
  ensureContains(step73, "/system/preflight/latest", "step73 preflight latest endpoint coverage");
  ensureContains(step73, "admin-mutation-matrix.json", "step73 admin mutation evidence");
  ensureContains(step73, "route-guard-parity.json", "step73 route guard evidence");
  ensureContains(step73, "unauthorized-matrix.json", "step73 unauthorized evidence");
  ensureContains(step73, "middleware-route-checks.json", "step73 middleware evidence");
  ensureContains(step73, "reason=invalid", "step73 invalid-session redirect assertion");

  ensureContains(step72Alias, "./step73-runtime-rbac-smoke.js", "step72 alias delegation to step73");

  ensureContains("docs/operations/runtime-validation-matrix.md", "step73:runtime-rbac-smoke", "step73 command in matrix");
  ensureContains("docs/operations/runtime-validation-matrix.md", "step72:runtime-rbac-smoke", "step72 alias command in matrix");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME73-RBAC-001", "step73 sysops check row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME73-ROUTE-002", "step73 middleware check row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "Blocking", "blocking failure classification");

  ensureContains("package.json", "step72:runtime-rbac-smoke", "step72 rbac alias script wiring");
  ensureContains("package.json", "step73:runtime-rbac-smoke", "step73 script wiring");
  ensureContains("package.json", "verify:step73-auth-rbac-session-route-guard-live-tests", "step73 verifier wiring");

  console.log("verify-step-73-auth-rbac-session-route-guard-live-tests:ok", {
    verified: [step73, step72Alias, "docs/operations/runtime-validation-matrix.md", "package.json"]
  });
}

main();

