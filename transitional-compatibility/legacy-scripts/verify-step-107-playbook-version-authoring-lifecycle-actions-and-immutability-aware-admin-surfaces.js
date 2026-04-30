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
  const detail = "apps/web-console/src/features/admin/catalog/playbook-detail-screen.tsx";
  const versionForm = "apps/web-console/src/features/admin/catalog/playbook-version-form.tsx";
  const createScreen = "apps/web-console/src/features/admin/catalog/playbook-version-create-screen.tsx";
  const editScreen = "apps/web-console/src/features/admin/catalog/playbook-version-edit-screen.tsx";
  const createRoute = "apps/web-console/src/app/(protected)/admin/playbooks/[playbookId]/versions/new/page.tsx";
  const editRoute = "apps/web-console/src/app/(protected)/admin/playbooks/[playbookId]/versions/[versionId]/edit/page.tsx";

  [api, detail, versionForm, createScreen, editScreen, createRoute, editRoute, "package.json"].forEach(ensureExists);

  ensureContains(api, "createPlaybookVersion(", "create version API method");
  ensureContains(api, "updatePlaybookVersion(", "update version API method");
  ensureContains(api, "approvePlaybookVersion(", "approve version API method");
  ensureContains(api, "deprecatePlaybookVersion(", "deprecate version API method");

  ensureContains(versionForm, "export function PlaybookVersionForm", "version form export");
  ensureContains(versionForm, "Qualification ruleset", "version ruleset JSON input");
  ensureContains(versionForm, "isImmutabilityGuardrailError", "immutability parsing in form");

  ensureContains(createScreen, "PlaybookVersionForm", "create version screen uses shared form");
  ensureContains(editScreen, "PlaybookVersionForm", "edit version screen uses shared form");

  ensureContains(detail, "Create version", "version create CTA on detail");
  ensureContains(detail, "Approve", "version approve action");
  ensureContains(detail, "Deprecate", "version deprecate action");
  ensureContains(detail, "Immutability guardrail", "immutability warning panel");
  ensureContains(detail, "await load();", "full reload after lifecycle action");

  ensureContains(createRoute, "SurfaceGuard", "create version route guard");
  ensureContains(editRoute, "SurfaceGuard", "edit version route guard");

  ensureContains(
    "package.json",
    "step107:playbook-version-authoring-lifecycle-actions-and-immutability-aware-admin-surfaces",
    "step107 script wiring"
  );
  ensureContains(
    "package.json",
    "verify:step107-playbook-version-authoring-lifecycle-actions-and-immutability-aware-admin-surfaces",
    "verify step107 script wiring"
  );

  console.log("verify-step-107-playbook-version-authoring-lifecycle-actions-and-immutability-aware-admin-surfaces:ok", {
    verified: [api, detail, versionForm, createScreen, editScreen, createRoute, editRoute, "package.json"]
  });
}

main();

