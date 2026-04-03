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
    "services/api/src/modules/outbound-composition/outbound-composition.controller.ts",
    "apps/web-console/src/features/composition/api/composition-api.ts",
    "apps/web-console/src/features/composition/composition-workbench-screen.tsx",
    "apps/web-console/src/features/composition/composition-run-detail-screen.tsx",
    "apps/web-console/src/app/(protected)/admin/composition/page.tsx",
    "apps/web-console/src/app/(protected)/admin/composition/runs/page.tsx",
    "apps/web-console/src/app/(protected)/admin/composition/runs/[runId]/page.tsx",
    "apps/web-console/src/app/(protected)/operator/composition/page.tsx",
    "apps/web-console/src/app/(protected)/operator/composition/runs/page.tsx",
    "apps/web-console/src/app/(protected)/operator/composition/runs/[runId]/page.tsx"
  ];

  for (const file of requiredFiles) {
    ensureExists(file);
  }

  ensureContains(
    "services/api/src/modules/outbound-composition/outbound-composition.controller.ts",
    "@Post(\"runs/:runId/retry\")",
    "Retry endpoint wiring"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/outbound-composition.controller.ts",
    "@Post(\"runs/:runId/override\")",
    "Override endpoint wiring"
  );
  ensureContains(
    "services/api/src/modules/outbound-composition/outbound-composition.controller.ts",
    "@Get(\"runs/:runId/history\")",
    "Run history endpoint wiring"
  );
  ensureContains(
    "apps/web-console/src/features/composition/composition-run-detail-screen.tsx",
    "ActionTimeline",
    "Evidence/timeline UI primitive usage"
  );
  ensureContains(
    "apps/web-console/src/features/composition/composition-run-detail-screen.tsx",
    "retryRun(",
    "Retry action UI wiring"
  );
  ensureContains(
    "apps/web-console/src/features/composition/composition-run-detail-screen.tsx",
    "overrideRun(",
    "Override action UI wiring"
  );
  ensureContains(
    "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx",
    "/admin/composition/runs",
    "Campaign detail deep link into composition workbench"
  );

  console.log("verify-step-66-composition-workbench:ok", {
    requiredFiles: requiredFiles.length,
    verified: [
      "composition_workbench_routes",
      "composition_run_detail_route",
      "retry_override_action_wiring",
      "campaign_detail_deep_links",
      "evidence_timeline_reuse"
    ]
  });
}

main();

