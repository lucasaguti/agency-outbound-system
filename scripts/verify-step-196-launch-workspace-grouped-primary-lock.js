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

function ensureNotContains(file, needle, label) {
  const text = read(file);
  if (text.includes(needle)) {
    throw new Error(`Unexpected ${label} in ${file}`);
  }
}

function main() {
  const workspace = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const packageJson = "package.json";

  [workspace, packageJson].forEach(ensureExists);

  ensureContains(workspace, "const requiredGroupsPrimary = requiredGroups;", "grouped required groups primary lock");
  ensureContains(workspace, "const optionalGroupsPrimary = optionalGroups;", "grouped optional groups primary lock");
  ensureNotContains(
    workspace,
    "fallbackRequiredChecks.length > 0",
    "flat-required synthesized primary grouping fallback"
  );
  ensureNotContains(
    workspace,
    "fallbackOptionalChecks.length > 0",
    "flat-optional synthesized primary grouping fallback"
  );
  ensureContains(workspace, "Legacy flat checks (compatibility view)", "flat checks diagnostics-only section retained");
  ensureContains(workspace, "Transitional fallback-only view", "flat checks explicit non-authoritative label");

  ensureContains(packageJson, "step196:launch-workspace-grouped-primary-lock", "step196 script wiring");
  ensureContains(
    packageJson,
    "verify:step196-launch-workspace-grouped-primary-lock",
    "verify step196 script wiring"
  );

  console.log("verify-step-196-launch-workspace-grouped-primary-lock:ok", {
    verified: [workspace, packageJson]
  });
}

main();

