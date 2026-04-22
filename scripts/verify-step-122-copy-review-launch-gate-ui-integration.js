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
  const campaignsApi = "apps/web-console/src/features/campaigns/api/campaigns-api.ts";
  const detail = "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx";
  const workspace = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const packageJson = "package.json";

  [campaignsApi, detail, workspace, packageJson].forEach(ensureExists);

  ensureContains(campaignsApi, "createCopyReview", "copy-review create api method");
  ensureContains(campaignsApi, "updateCopyReview", "copy-review update api method");
  ensureContains(campaignsApi, "deleteCopyReview", "copy-review delete api method");

  ensureContains(detail, "copy-review-editor", "copy-review editor anchor");
  ensureContains(detail, "Create copy review", "copy-review create UI action");
  ensureContains(detail, "Update latest review", "copy-review update UI action");
  ensureContains(detail, "Set latest status to PASS or WARNING", "copy-review launch gate guidance");
  ensureContains(detail, "Latest review metadata", "copy-review metadata visibility");

  ensureContains(workspace, "Copy-review gate", "launch workspace copy-review blocker card heading");
  ensureContains(workspace, "Resolve now in copy-review editor", "launch workspace copy-review resolve link");
  ensureContains(workspace, "copy_review_status", "copy-review launch-check guidance message");

  ensureContains(
    packageJson,
    "step122:copy-review-launch-gate-ui-integration",
    "step122 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step122-copy-review-launch-gate-ui-integration",
    "verify step122 script wiring"
  );

  console.log("verify-step-122-copy-review-launch-gate-ui-integration:ok", {
    verified: [campaignsApi, detail, workspace, packageJson]
  });
}

main();

