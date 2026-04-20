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
  const api = "apps/web-console/src/features/admin/catalog/api/admin-catalog-api.ts";

  [api, "package.json"].forEach(ensureExists);

  ensureContains(api, "function normalizePlaybookRecord(record: CatalogRecord)", "playbook boundary normalizer helper");
  ensureContains(api, "name: readOptionalText(record.name) ?? readOptionalText(record.playbookName)", "name compat normalization");
  ensureContains(api, "description: readOptionalText(record.description) ?? readOptionalText(record.notes)", "description compat normalization");

  ensureContains(
    api,
    "return request<CatalogRecord[]>(\"/playbooks\").then((rows) => rows.map(normalizePlaybookRecord));",
    "listPlaybooks reuses normalizer"
  );
  ensureContains(
    api,
    "return request<CatalogRecord>(`/playbooks/${playbookId}`).then(normalizePlaybookRecord);",
    "getPlaybook reuses normalizer"
  );

  ensureContains(
    "package.json",
    "step110:playbook-api-boundary-normalization-name-and-description-compat-layer",
    "step110 script wiring"
  );
  ensureContains(
    "package.json",
    "verify:step110-playbook-api-boundary-normalization-name-and-description-compat-layer",
    "verify step110 script wiring"
  );

  console.log("verify-step-110-playbook-api-boundary-normalization-name-and-description-compat-layer:ok", {
    verified: [api, "package.json"]
  });
}

main();

