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
  const createApi = "apps/web-console/src/features/admin/sending-identities/api/create-sending-identities-api.ts";
  const compatApi = "apps/web-console/src/features/admin/sending-identities/api/sending-identities-api.ts";
  const sharedForm = "apps/web-console/src/features/admin/sending-identities/shared/sending-identity-form.tsx";
  const createScreen = "apps/web-console/src/features/admin/sending-identities/sending-identity-create-screen.tsx";
  const editScreen = "apps/web-console/src/features/admin/sending-identities/sending-identity-edit-screen.tsx";
  const listScreen = "apps/web-console/src/features/admin/sending-identities/sending-identities-screen.tsx";
  const listRoute = "apps/web-console/src/app/(protected)/admin/sending-identities/page.tsx";
  const newRoute = "apps/web-console/src/app/(protected)/admin/sending-identities/new/page.tsx";
  const editRoute = "apps/web-console/src/app/(protected)/admin/sending-identities/[identityId]/edit/page.tsx";
  const detailRoute = "apps/web-console/src/app/(protected)/admin/sending-identities/[identityId]/page.tsx";

  [createApi, compatApi, sharedForm, createScreen, editScreen, listScreen, listRoute, newRoute, editRoute, detailRoute].forEach(
    ensureExists
  );

  ensureContains(createApi, "createIdentity(", "create identity API method");
  ensureContains(createApi, "updateIdentity(", "update identity API method");
  ensureContains(createApi, "deleteIdentity(", "delete identity API method");
  ensureContains(createApi, "getIdentity(", "get identity API method");
  ensureContains(createApi, "setAuthStatus(", "auth status method");
  ensureContains(createApi, "setWarmupState(", "warmup method");

  ensureContains(compatApi, "export * from \"./create-sending-identities-api\"", "API compatibility export");

  ensureContains(sharedForm, "export function SendingIdentityForm", "shared form export");
  ensureContains(sharedForm, "createClientsApi", "client dropdown source");
  ensureContains(sharedForm, "Client list unavailable", "client fallback copy");

  ensureContains(createScreen, "SendingIdentityForm", "create screen uses shared form");
  ensureContains(editScreen, "SendingIdentityForm", "edit screen uses shared form");

  ensureContains(listScreen, "Create identity", "list create affordance");
  ensureContains(listScreen, "Set up DNS", "list setup-DNS affordance");
  ensureContains(listScreen, "Edit", "list edit affordance");
  ensureContains(listScreen, "Delete", "list delete affordance");
  ensureContains(listScreen, "Lifecycle status", "clear lifecycle status copy");
  ensureContains(listScreen, "DNS/Auth status", "clear auth status copy");

  ensureContains(newRoute, "SurfaceGuard", "new route guard");
  ensureContains(editRoute, "SurfaceGuard", "edit route guard");
  ensureContains(detailRoute, "SurfaceGuard", "detail entrypoint route guard");

  ensureContains("package.json", "step89:sending-identity-first-class-crud-ui-api-parity-and-route-wiring", "step89 script wiring");
  ensureContains(
    "package.json",
    "verify:step89-sending-identity-first-class-crud-ui-api-parity-and-route-wiring",
    "verify step89 script wiring"
  );

  console.log("verify-step-89-sending-identity-first-class-crud-ui-api-parity-and-route-wiring:ok", {
    verified: [
      createApi,
      compatApi,
      sharedForm,
      createScreen,
      editScreen,
      listScreen,
      listRoute,
      newRoute,
      editRoute,
      detailRoute,
      "package.json"
    ]
  });
}

main();

