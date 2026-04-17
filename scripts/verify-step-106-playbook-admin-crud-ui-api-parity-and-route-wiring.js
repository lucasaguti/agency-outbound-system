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
  const form = "apps/web-console/src/features/admin/catalog/playbook-form.tsx";
  const createScreen = "apps/web-console/src/features/admin/catalog/playbook-create-screen.tsx";
  const editScreen = "apps/web-console/src/features/admin/catalog/playbook-edit-screen.tsx";
  const catalogScreen = "apps/web-console/src/features/admin/catalog/playbooks-catalog-screen.tsx";
  const detailScreen = "apps/web-console/src/features/admin/catalog/playbook-detail-screen.tsx";
  const newRoute = "apps/web-console/src/app/(protected)/admin/playbooks/new/page.tsx";
  const editRoute = "apps/web-console/src/app/(protected)/admin/playbooks/[playbookId]/edit/page.tsx";
  const detailRoute = "apps/web-console/src/app/(protected)/admin/playbooks/[playbookId]/page.tsx";

  [api, form, createScreen, editScreen, catalogScreen, detailScreen, newRoute, editRoute, detailRoute, "package.json"].forEach(ensureExists);

  ensureContains(api, "createPlaybook(", "create playbook API method");
  ensureContains(api, "updatePlaybook(", "update playbook API method");
  ensureContains(api, "deletePlaybook(", "delete playbook API method");

  ensureContains(form, "export function PlaybookForm", "shared playbook form export");
  ensureContains(form, "Create playbook", "create submit label");
  ensureContains(form, "Save playbook", "edit submit label");

  ensureContains(createScreen, "PlaybookForm", "create screen uses shared form");
  ensureContains(editScreen, "PlaybookForm", "edit screen uses shared form");

  ensureContains(catalogScreen, "Create playbook", "catalog create CTA");
  ensureContains(catalogScreen, "Edit", "catalog edit CTA");
  ensureContains(catalogScreen, "Delete", "catalog delete CTA");
  ensureContains(catalogScreen, "playbook-deleted", "catalog notice query handling");
  ensureContains(catalogScreen, "window.confirm", "catalog delete confirmation");

  ensureContains(detailScreen, "Edit playbook", "detail edit CTA");
  ensureContains(detailScreen, "Delete playbook", "detail delete CTA");
  ensureContains(detailScreen, "Version management (Step 107)", "detail Step 107 placeholder/deep-link");
  ensureContains(detailScreen, "window.confirm", "detail delete confirmation");

  ensureContains(newRoute, "SurfaceGuard", "new route guard");
  ensureContains(editRoute, "SurfaceGuard", "edit route guard");
  ensureContains(detailRoute, "SurfaceGuard", "detail route guard");

  ensureContains(
    "package.json",
    "step106:playbook-admin-crud-ui-api-parity-and-route-wiring",
    "step106 script wiring"
  );
  ensureContains(
    "package.json",
    "verify:step106-playbook-admin-crud-ui-api-parity-and-route-wiring",
    "verify step106 script wiring"
  );

  console.log("verify-step-106-playbook-admin-crud-ui-api-parity-and-route-wiring:ok", {
    verified: [api, form, createScreen, editScreen, catalogScreen, detailScreen, newRoute, editRoute, detailRoute, "package.json"]
  });
}

main();

