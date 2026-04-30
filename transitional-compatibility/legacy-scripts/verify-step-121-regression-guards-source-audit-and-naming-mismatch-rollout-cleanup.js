/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

const ADMIN_ROOT = "apps/web-console/src/features/admin";
const PACKAGE_JSON = "package.json";
const ALLOWED_WRAPPER_PRESET_FALLBACK = "apps/web-console/src/features/admin/sequence-presets/api/sequence-presets-api.ts";
const BENCHMARK_WARNING_ALLOWLIST = new Set([
  "apps/web-console/src/features/admin/catalog/playbooks-catalog-screen.tsx",
  "apps/web-console/src/features/admin/catalog/playbook-version-form.tsx"
]);

function resolve(file) {
  return path.resolve(process.cwd(), file);
}

function read(file) {
  return fs.readFileSync(resolve(file), "utf8");
}

function ensureExists(file) {
  if (!fs.existsSync(resolve(file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const text = read(file);
  if (!text.includes(needle)) {
    throw new Error(`Expected ${label} in ${file}`);
  }
}

function collectFilesRecursive(dir, output = []) {
  for (const entry of fs.readdirSync(resolve(dir), { withFileTypes: true })) {
    const relative = path.join(dir, entry.name).replace(/\\/g, "/");
    if (entry.isDirectory()) {
      collectFilesRecursive(relative, output);
      continue;
    }

    if (relative.endsWith(".ts") || relative.endsWith(".tsx")) {
      output.push(relative);
    }
  }
  return output;
}

function findLegacyHits(files, key) {
  return files.filter((file) => read(file).includes(key));
}

function main() {
  ensureExists(ADMIN_ROOT);
  ensureExists(PACKAGE_JSON);
  ensureExists(ALLOWED_WRAPPER_PRESET_FALLBACK);
  Array.from(BENCHMARK_WARNING_ALLOWLIST).forEach(ensureExists);

  const allAdminFiles = collectFilesRecursive(ADMIN_ROOT);
  const uiFiles = allAdminFiles.filter((file) => !file.includes("/api/"));

  const uiPresetNameHits = findLegacyHits(uiFiles, "presetName");
  const uiProfileNameHits = findLegacyHits(uiFiles, "profileName").filter((file) => !BENCHMARK_WARNING_ALLOWLIST.has(file));

  if (uiPresetNameHits.length > 0) {
    throw new Error(`Legacy presetName detected in authoritative UI source files: ${uiPresetNameHits.join(", ")}`);
  }

  if (uiProfileNameHits.length > 0) {
    throw new Error(`Legacy profileName detected in authoritative UI source files: ${uiProfileNameHits.join(", ")}`);
  }

  const wrapperText = read(ALLOWED_WRAPPER_PRESET_FALLBACK);
  if (!wrapperText.includes("record.presetName")) {
    throw new Error(`Expected narrow presetName compatibility fallback in ${ALLOWED_WRAPPER_PRESET_FALLBACK}`);
  }

  const benchmarkWarnings = Array.from(BENCHMARK_WARNING_ALLOWLIST).filter((file) => read(file).includes("profileName"));
  if (benchmarkWarnings.length > 0) {
    console.warn("verify-step-121 warning: benchmark allowlist retains profileName by design", { files: benchmarkWarnings });
  }

  ensureContains(
    PACKAGE_JSON,
    "step121:regression-guards-source-audit-and-naming-mismatch-rollout-cleanup",
    "step121 script wiring"
  );
  ensureContains(
    PACKAGE_JSON,
    "verify:step121-regression-guards-source-audit-and-naming-mismatch-rollout-cleanup",
    "verify step121 script wiring"
  );

  console.log("verify-step-121-regression-guards-source-audit-and-naming-mismatch-rollout-cleanup:ok", {
    scannedUiFiles: uiFiles.length,
    benchmarkWarnings,
    verified: [ADMIN_ROOT, ALLOWED_WRAPPER_PRESET_FALLBACK, PACKAGE_JSON]
  });
}

main();
