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
  const workspace = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const campaignCreate = "apps/web-console/src/features/admin/campaigns/campaign-create-screen.tsx";
  const packageJson = "package.json";

  [workspace, campaignCreate, packageJson].forEach(ensureExists);

  ensureContains(workspace, "Dependency bundles", "bundle section container");
  ensureContains(workspace, "Strategy bundle", "strategy bundle section");
  ensureContains(workspace, "Sequence & copy bundle", "sequence and copy bundle section");
  ensureContains(workspace, "Create missing playbook", "create-missing action for strategy bundle");
  ensureContains(workspace, "Replace playbook selection", "replace action for strategy bundle");
  ensureContains(workspace, "Create missing sequence preset", "create-missing action for sequence bundle");
  ensureContains(workspace, "Create missing template", "template create action from workspace");

  ensureContains(workspace, "returnTo=", "URL-based return context in links");
  ensureContains(workspace, "stage=", "URL-based stage preservation");
  ensureContains(workspace, "sessionStorage", "sessionStorage draft persistence hook");
  ensureContains(workspace, "State restored", "visible restore-state notice header");
  ensureContains(workspace, "Restored launch workspace draft selections", "visible restore-state notice body");

  ensureContains(campaignCreate, "useSearchParams", "campaign create return-state query support");
  ensureContains(campaignCreate, "returnTo", "campaign create return target support");
  ensureContains(campaignCreate, "Return to launch workspace", "campaign create return link");

  ensureContains(
    packageJson,
    "step114:campaign-launch-dependency-bundles-inline-create-flows-and-state-preservation",
    "step114 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step114-campaign-launch-dependency-bundles-inline-create-flows-and-state-preservation",
    "verify step114 script wiring"
  );

  console.log("verify-step-114-campaign-launch-dependency-bundles-inline-create-flows-and-state-preservation:ok", {
    verified: [workspace, campaignCreate, packageJson]
  });
}

main();

