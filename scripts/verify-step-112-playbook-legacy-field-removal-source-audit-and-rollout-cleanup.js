/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

function ensureExists(file) {
  if (!fs.existsSync(path.resolve(process.cwd(), file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

function read(file) {
  return fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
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
  const api = "apps/web-console/src/features/admin/catalog/api/admin-catalog-api.ts";
  const playbookForm = "apps/web-console/src/features/admin/catalog/playbook-form.tsx";
  const packageJson = "package.json";

  const step111Targets = [
    "apps/web-console/src/features/admin/catalog/playbooks-catalog-screen.tsx",
    "apps/web-console/src/features/admin/catalog/playbook-detail-screen.tsx",
    "apps/web-console/src/features/admin/offers/offer-create-screen.tsx",
    "apps/web-console/src/features/admin/campaigns/campaign-create-screen.tsx",
    "apps/web-console/src/features/admin/templates/template-form.tsx",
    "apps/web-console/src/features/admin/sequence-presets/sequence-preset-form.tsx"
  ];

  [api, playbookForm, packageJson, ...step111Targets].forEach(ensureExists);

  ensureContains(api, "name: readOptionalText(record.name)", "canonical name mapping without legacy fallback");
  ensureContains(api, "description: readOptionalText(record.description)", "canonical description mapping without legacy fallback");
  ensureNotContains(api, "record.playbookName", "legacy playbookName fallback in API normalizer");
  ensureNotContains(api, "record.notes", "legacy notes fallback in API normalizer");

  step111Targets.forEach((file) => {
    ensureNotContains(file, "playbookName", "legacy playbookName usage in Step 111 targets");
    ensureNotContains(file, ".notes", "legacy notes usage in Step 111 targets");
  });

  ensureContains(
    playbookForm,
    "name: asString(record?.name, asString(record?.playbookName, \"\"))",
    "expected deferred playbook form compatibility fallback signature"
  );

  ensureContains(
    packageJson,
    "step112:playbook-legacy-field-removal-source-audit-and-rollout-cleanup",
    "step112 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step112-playbook-legacy-field-removal-source-audit-and-rollout-cleanup",
    "verify step112 script wiring"
  );

  console.log("verify-step-112-playbook-legacy-field-removal-source-audit-and-rollout-cleanup:ok", {
    api,
    auditedTargets: step111Targets,
    deferredCompatibility: {
      file: playbookForm,
      note: "playbook-form fallback intentionally retained in Step 112; verifier fails if this signature changes unexpectedly"
    }
  });
}

main();

