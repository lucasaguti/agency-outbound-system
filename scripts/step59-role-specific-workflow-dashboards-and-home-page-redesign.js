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
    "apps/web-console/src/components/dashboard/DashboardSection.tsx",
    "apps/web-console/src/components/dashboard/DashboardMetricStrip.tsx",
    "apps/web-console/src/components/dashboard/DashboardPriorityCard.tsx",
    "apps/web-console/src/components/dashboard/DashboardWorkList.tsx",
    "apps/web-console/src/components/dashboard/QuickActionBar.tsx",
    "apps/web-console/src/components/dashboard/RecentChangesPanel.tsx",
    "apps/web-console/src/components/dashboard/HealthSummaryPanel.tsx",
    "apps/web-console/src/components/dashboard/BlockerSummaryPanel.tsx",
    "apps/web-console/src/components/dashboard/NarrativeSummaryCard.tsx",
    "apps/web-console/src/features/admin/admin-dashboard-api.ts",
    "apps/web-console/src/features/operator/operator-dashboard-api.ts",
    "apps/web-console/src/features/client/client-dashboard-api.ts",
    "apps/web-console/src/app/(protected)/admin/page.tsx",
    "apps/web-console/src/app/(protected)/operator/page.tsx",
    "apps/web-console/src/app/(protected)/client/page.tsx"
  ];

  for (const file of requiredFiles) {
    ensureExists(file);
  }

  ensureContains(
    "apps/web-console/src/app/(protected)/admin/page.tsx",
    "Admin Control Center",
    "Admin dashboard identity"
  );
  ensureContains(
    "apps/web-console/src/app/(protected)/operator/page.tsx",
    "Operator Work Queue",
    "Operator dashboard identity"
  );
  ensureContains(
    "apps/web-console/src/app/(protected)/client/page.tsx",
    "Client Performance Overview",
    "Client dashboard identity"
  );

  ensureContains(
    "apps/web-console/src/features/admin/admin-dashboard-api.ts",
    "Promise.allSettled",
    "Admin degraded state orchestration"
  );
  ensureContains(
    "apps/web-console/src/features/operator/operator-dashboard-api.ts",
    "Promise.allSettled",
    "Operator degraded state orchestration"
  );
  ensureContains(
    "apps/web-console/src/features/client/client-dashboard-api.ts",
    "Promise.allSettled",
    "Client degraded state orchestration"
  );

  ensureContains(
    "apps/web-console/src/app/(protected)/admin/page.tsx",
    "DashboardMetricStrip",
    "Admin shared dashboard primitives usage"
  );
  ensureContains(
    "apps/web-console/src/app/(protected)/operator/page.tsx",
    "DashboardWorkList",
    "Operator prioritized worklist usage"
  );
  ensureContains(
    "apps/web-console/src/app/(protected)/client/page.tsx",
    "NarrativeSummaryCard",
    "Client narrative summary usage"
  );

  console.log("step59-role-specific-workflow-dashboards-and-home-page-redesign:ok", {
    requiredFiles: requiredFiles.length,
    verified: ["shared_primitives", "dashboard_adapters", "home_page_redesign", "degraded_states"]
  });
}

main();

