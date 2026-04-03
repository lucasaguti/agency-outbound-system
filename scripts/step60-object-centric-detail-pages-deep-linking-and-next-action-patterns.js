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
    "apps/web-console/src/components/detail/detail-types.ts",
    "apps/web-console/src/components/detail/DetailPageHeader.tsx",
    "apps/web-console/src/components/detail/DetailSummaryCard.tsx",
    "apps/web-console/src/components/detail/StatusFieldGrid.tsx",
    "apps/web-console/src/components/detail/DependencyListCard.tsx",
    "apps/web-console/src/components/detail/RelatedObjectsPanel.tsx",
    "apps/web-console/src/components/detail/NextActionPanel.tsx",
    "apps/web-console/src/components/detail/ActivityTimelinePanel.tsx",
    "apps/web-console/src/components/detail/EvidenceSummaryPanel.tsx",
    "apps/web-console/src/components/detail/DetailPageTabs.tsx",
    "apps/web-console/src/features/admin/clients/client-detail-screen.tsx",
    "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx",
    "apps/web-console/src/features/operator/thread-detail/thread-detail-screen.tsx",
    "apps/web-console/src/features/client/reports/report-detail-screen.tsx"
  ];

  for (const file of requiredFiles) {
    ensureExists(file);
  }

  ensureContains("apps/web-console/src/features/admin/clients/client-detail-screen.tsx", "DetailPageHeader", "Client detail header standardization");
  ensureContains("apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx", "NextActionPanel", "Campaign next action panel");
  ensureContains("apps/web-console/src/features/operator/thread-detail/thread-detail-screen.tsx", "RelatedObjectsPanel", "Thread related-object deep links");
  ensureContains("apps/web-console/src/features/client/reports/report-detail-screen.tsx", "DependencyListCard", "Report dependency visibility");

  console.log("step60-object-centric-detail-pages-deep-linking-and-next-action-patterns:ok", {
    requiredFiles: requiredFiles.length,
    verified: ["detail_primitives", "four_page_standardization", "deep_links", "next_action_patterns"]
  });
}

main();

