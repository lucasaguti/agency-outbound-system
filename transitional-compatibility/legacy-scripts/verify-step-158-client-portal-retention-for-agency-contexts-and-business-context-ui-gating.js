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
  const routeAccessFile = "apps/web-console/src/lib/auth/route-access.ts";
  const surfaceGuardFile = "apps/web-console/src/components/auth/surface-guard.tsx";
  const middlewareFile = "apps/web-console/src/middleware.ts";
  const clientHomeFile = "apps/web-console/src/app/(protected)/client/page.tsx";
  const clientReportsRouteFile = "apps/web-console/src/app/(protected)/client/reports/page.tsx";
  const packageJson = "package.json";

  [routeAccessFile, surfaceGuardFile, middlewareFile, clientHomeFile, clientReportsRouteFile, packageJson].forEach(ensureExists);

  ensureContains(routeAccessFile, "export function isClientPortalAllowed", "client-portal gating helper");
  ensureContains(routeAccessFile, "session.ownershipAccountType === \"BUSINESS\"", "business-context block in route-access helper");
  ensureContains(routeAccessFile, "return surface === \"client\" && isClientPortalAllowed(session)", "client surface access gating");
  ensureContains(routeAccessFile, "Client portal is agency-only in v1.5", "business-specific deny reason text");

  ensureContains(surfaceGuardFile, "getDeniedReason(surface, session)", "surface guard passes session to deny reason");

  ensureContains(middlewareFile, "function isClientPortalAllowedFromPayload", "middleware client-portal payload gating helper");
  ensureContains(middlewareFile, "ownershipAccountType === \"BUSINESS\"", "middleware business-context block");
  ensureContains(middlewareFile, "return surface === \"client\" && isClientPortalAllowedFromPayload(payload)", "middleware client route gate");

  ensureContains(clientHomeFile, "<SurfaceGuard surface=\"client\">", "client home still retained for client surface");
  ensureContains(clientReportsRouteFile, "<SurfaceGuard surface=\"client\">", "client reports route retained for client surface");

  ensureContains(
    packageJson,
    "step158:client-portal-retention-for-agency-contexts-and-business-context-ui-gating",
    "step158 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step158-client-portal-retention-for-agency-contexts-and-business-context-ui-gating",
    "verify:step158 script wiring"
  );

  console.log("verify-step-158-client-portal-retention-for-agency-contexts-and-business-context-ui-gating:ok", {
    verified: [routeAccessFile, surfaceGuardFile, middlewareFile, clientHomeFile, clientReportsRouteFile, packageJson]
  });
}

main();

