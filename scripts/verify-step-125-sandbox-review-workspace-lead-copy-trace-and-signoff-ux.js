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
  const routeFile = "apps/web-console/src/app/(protected)/admin/campaigns/sandbox/[sessionId]/page.tsx";
  const screenFile = "apps/web-console/src/features/admin/sandbox/sandbox-session-review-screen.tsx";
  const apiFile = "apps/web-console/src/features/admin/sandbox/api/campaign-sandbox-api.ts";
  const packageJson = "package.json";

  [routeFile, screenFile, apiFile, packageJson].forEach(ensureExists);

  ensureContains(routeFile, "SandboxSessionReviewScreen", "sandbox review screen route wiring");
  ensureContains(routeFile, "surface=\"admin\"", "admin surface guard");

  ensureContains(screenFile, "DetailPageTabs", "single-page section tabs");
  ensureContains(screenFile, "Overview", "overview tab section");
  ensureContains(screenFile, "Lead Set", "lead set tab section");
  ensureContains(screenFile, "Copy Outputs", "copy outputs tab section");
  ensureContains(screenFile, "Runtime Trace", "runtime trace tab section");
  ensureContains(screenFile, "Signoff", "signoff tab section");
  ensureContains(screenFile, "No live dispatch", "explicit no-dispatch warning banner");
  ensureContains(screenFile, "READY_FOR_LIVE_CONSIDERATION", "approved verdict option");
  ensureContains(screenFile, "NEEDS_COPY_REVISION", "copy-revision verdict option");
  ensureContains(screenFile, "NEEDS_LEAD_QUALIFICATION_CHANGES", "lead-qualification verdict option");
  ensureContains(screenFile, "NEEDS_SYSTEM_POLICY_FIX", "system-policy verdict option");

  ensureContains(apiFile, "createCampaignSandboxApi", "sandbox API client wrapper");
  ensureContains(apiFile, "getSession(sessionId: string)", "sandbox session detail API call");
  ensureContains(apiFile, "submitReviewState", "sandbox review-state submission");

  ensureContains(
    packageJson,
    "step125:sandbox-review-workspace-lead-copy-trace-and-signoff-ux",
    "step125 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step125-sandbox-review-workspace-lead-copy-trace-and-signoff-ux",
    "verify:step125 script wiring"
  );

  console.log("verify-step-125-sandbox-review-workspace-lead-copy-trace-and-signoff-ux:ok", {
    verified: [routeFile, screenFile, apiFile, packageJson]
  });
}

main();

