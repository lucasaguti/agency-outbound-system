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
  const targets = [
    "apps/web-console/src/features/admin/catalog/playbooks-catalog-screen.tsx",
    "apps/web-console/src/features/admin/catalog/playbook-detail-screen.tsx",
    "apps/web-console/src/features/admin/offers/offer-create-screen.tsx",
    "apps/web-console/src/features/admin/campaigns/campaign-create-screen.tsx",
    "apps/web-console/src/features/admin/templates/template-form.tsx",
    "apps/web-console/src/features/admin/sequence-presets/sequence-preset-form.tsx"
  ];

  const deferredFormFallback = "apps/web-console/src/features/admin/catalog/playbook-form.tsx";
  const packageJson = "package.json";

  [...targets, deferredFormFallback, packageJson].forEach(ensureExists);

  ensureContains(targets[0], "asString(row.name)", "catalog playbook name canonical read");
  ensureContains(targets[1], "asString(playbook.name)", "detail playbook name canonical read");
  ensureContains(targets[1], "asString(playbook.description", "detail playbook description canonical read");
  ensureContains(targets[2], "asString(row.name)", "offer create playbook name canonical read");
  ensureContains(targets[3], "asString(row.name)", "campaign create playbook name canonical read");
  ensureContains(targets[4], "asString(playbook.name)", "template form playbook name canonical read");
  ensureContains(targets[5], "asString(playbook.name)", "sequence preset form playbook name canonical read");

  targets.forEach((file) => {
    ensureNotContains(file, "playbookName", "legacy playbookName field read");
    ensureNotContains(file, ".notes", "legacy notes field read");
  });

  ensureContains(
    deferredFormFallback,
    "asString(record?.name, asString(record?.playbookName, \"\"))",
    "deferred playbook form fallback note target"
  );

  ensureContains(
    packageJson,
    "step111:playbook-ui-consumer-migration-to-canonical-name-and-description-fields",
    "step111 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step111-playbook-ui-consumer-migration-to-canonical-name-and-description-fields",
    "verify step111 script wiring"
  );

  console.log("verify-step-111-playbook-ui-consumer-migration-to-canonical-name-and-description-fields:ok", {
    verifiedTargets: targets,
    deferredCompatibility: {
      file: deferredFormFallback,
      note: "playbook-form fallback retained intentionally; removal is deferred to later cleanup step"
    }
  });
}

main();

