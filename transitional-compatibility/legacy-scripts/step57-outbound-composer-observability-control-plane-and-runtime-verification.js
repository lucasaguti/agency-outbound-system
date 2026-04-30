/* eslint-disable no-console */

const fs = require("node:fs");
const path = require("node:path");

const ROOT = process.cwd();

function fail(message) {
  throw new Error(message);
}

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), "utf8");
}

function ensureExists(file) {
  if (!fs.existsSync(path.join(ROOT, file))) {
    fail(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const content = read(file);
  if (!content.includes(needle)) {
    fail(`${label} missing in ${file}: expected '${needle}'`);
  }
}

function main() {
  const requiredFiles = [
    "services/api/src/modules/campaigns/campaigns.service.ts",
    "services/api/src/modules/system-operations/system-operations.service.ts",
    "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx"
  ];

  for (const file of requiredFiles) {
    ensureExists(file);
  }

  ensureContains(
    "services/api/src/modules/campaigns/campaigns.service.ts",
    "composer_policy_configured",
    "Launch checks composer policy key"
  );
  ensureContains(
    "services/api/src/modules/campaigns/campaigns.service.ts",
    "composer_template_resolution",
    "Launch checks template resolution key"
  );
  ensureContains(
    "services/api/src/modules/campaigns/campaigns.service.ts",
    "composer_provider_ready",
    "Launch checks provider readiness key"
  );
  ensureContains(
    "services/api/src/modules/campaigns/campaigns.service.ts",
    "composer_fallback_ready",
    "Launch checks fallback readiness key"
  );

  ensureContains(
    "services/api/src/modules/system-operations/system-operations.service.ts",
    "collectComposerPreflightChecks",
    "Composer preflight collector"
  );
  ensureContains(
    "services/api/src/modules/system-operations/system-operations.service.ts",
    "composer_provider_configured",
    "Composer preflight provider check"
  );
  ensureContains(
    "services/api/src/modules/system-operations/system-operations.service.ts",
    "composer_template_resolution_dry_run",
    "Composer preflight template-resolution dry run check"
  );
  ensureContains(
    "services/api/src/modules/system-operations/system-operations.service.ts",
    "composer_deterministic_fallback_render",
    "Composer preflight deterministic fallback render check"
  );

  ensureContains(
    "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx",
    "Composer configuration visibility",
    "Campaign detail composer configuration panel"
  );
  ensureContains(
    "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx",
    "Recent composition runs",
    "Campaign detail recent composition run visibility"
  );

  console.log("step57-outbound-composer-observability-control-plane-and-runtime-verification:ok", {
    requiredFiles: requiredFiles.length,
    verified: ["launch_checks", "preflight_checks", "campaign_ui_visibility"]
  });
}

main();

