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
  const clientsListFile = "apps/web-console/src/features/admin/clients/clients-list-screen.tsx";
  const campaignsListFile = "apps/web-console/src/features/admin/campaigns/campaigns-list-screen.tsx";
  const clientsApiFile = "apps/web-console/src/features/admin/clients/api/clients-api.ts";
  const packageJson = "package.json";

  [clientsListFile, campaignsListFile, clientsApiFile, packageJson].forEach(ensureExists);

  // Agency client-management surface remains intact.
  ensureContains(clientsListFile, "<h1 style={{ margin: 0 }}>Clients</h1>", "clients admin surface retained");
  ensureContains(clientsListFile, "Client records remain available for agency workflows only", "business-lane agency-only notice");
  ensureContains(clientsListFile, "!isBusinessOwnership ? <Link href=\"/admin/clients/new\">New client</Link> : null", "business-gated new client action");

  // Business lane de-emphasis of client assumptions in campaign/admin list surfaces.
  ensureContains(campaignsListFile, "const isBusinessOwnership = session?.ownershipAccountType === \"BUSINESS\"", "business ownership detection on campaigns list");
  ensureContains(campaignsListFile, "without client-layer dependency", "business-lane campaign list guidance text");
  ensureContains(campaignsListFile, "clientScope:not_applicable_for_business", "business lane client-scope de-emphasis marker");

  // Preserve agency client-management API contracts.
  ensureContains(clientsApiFile, "export function createClientsApi", "clients api wrapper retained");

  // Script wiring.
  ensureContains(
    packageJson,
    "step159:admin-client-surfaces-filters-and-dependency-cleanup-for-v15-business-lanes",
    "step159 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step159-admin-client-surfaces-filters-and-dependency-cleanup-for-v15-business-lanes",
    "verify:step159 script wiring"
  );

  console.log("verify-step-159-admin-client-surfaces-filters-and-dependency-cleanup-for-v15-business-lanes:ok", {
    verified: [clientsListFile, campaignsListFile, clientsApiFile, packageJson]
  });
}

main();

