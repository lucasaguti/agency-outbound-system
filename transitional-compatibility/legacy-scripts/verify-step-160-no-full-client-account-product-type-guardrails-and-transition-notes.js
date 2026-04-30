/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

function read(file) {
  return fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
}

function ensureExists(file) {
  if (!fs.existsSync(path.resolve(process.cwd(), file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const text = read(file);
  if (!text.includes(needle)) {
    throw new Error(`Expected ${label} in ${file}`);
  }
}

function main() {
  const apiAuthTypesFile = "services/api/src/modules/auth/auth.types.ts";
  const webAuthTypesFile = "apps/web-console/src/lib/auth/types.ts";
  const routeAccessFile = "apps/web-console/src/lib/auth/route-access.ts";
  const packageJson = "package.json";

  [apiAuthTypesFile, webAuthTypesFile, routeAccessFile, packageJson].forEach(ensureExists);

  ensureContains(apiAuthTypesFile, "v1.5 product boundary note", "api auth transition note marker");
  ensureContains(apiAuthTypesFile, "not expanded as a full third primary product track", "api auth no-full-client-product wording");

  ensureContains(webAuthTypesFile, "v1.5 transition note", "web auth transition note marker");
  ensureContains(webAuthTypesFile, "not be treated as full product-parity account tracks", "web auth no-parity wording");

  ensureContains(routeAccessFile, "export function isFullClientAccountProductEnabled()", "explicit client-product guard helper");
  ensureContains(routeAccessFile, "return false;", "explicit disabled full-client-product guard");
  ensureContains(routeAccessFile, "no broad full client-account product track", "guardrail wording marker");

  ensureContains(
    packageJson,
    "step160:no-full-client-account-product-type-guardrails-and-transition-notes",
    "step160 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step160-no-full-client-account-product-type-guardrails-and-transition-notes",
    "verify:step160 script wiring"
  );

  console.log("verify-step-160-no-full-client-account-product-type-guardrails-and-transition-notes:ok", {
    verified: [apiAuthTypesFile, webAuthTypesFile, routeAccessFile, packageJson]
  });
}

main();

