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
    "apps/web-console/src/features/client-portal/client-home-api.ts",
    "apps/web-console/src/features/client-portal/client-campaigns-api.ts",
    "apps/web-console/src/features/client-portal/client-reports-api.ts",
    "apps/web-console/src/features/client-portal/client-handoffs-api.ts",
    "apps/web-console/src/features/client-portal/ClientSummaryHero.tsx",
    "apps/web-console/src/features/client-portal/ClientNarrativeCard.tsx",
    "apps/web-console/src/features/client-portal/ReportPreviewCard.tsx",
    "apps/web-console/src/features/client-portal/CampaignProgressCard.tsx",
    "apps/web-console/src/features/client-portal/HandoffTimelineCard.tsx",
    "apps/web-console/src/features/client-portal/MilestoneList.tsx",
    "apps/web-console/src/app/(protected)/client/page.tsx",
    "apps/web-console/src/features/client/campaign-overview/campaign-overview-screen.tsx",
    "apps/web-console/src/features/client/reports/reports-list-screen.tsx",
    "apps/web-console/src/features/client/reports/report-detail-screen.tsx",
    "apps/web-console/src/features/client/handoffs/handoff-log-screen.tsx"
  ];

  for (const file of requiredFiles) {
    ensureExists(file);
  }

  ensureContains("apps/web-console/src/app/(protected)/client/page.tsx", "ClientSummaryHero", "Client home hero narrative framing");
  ensureContains("apps/web-console/src/features/client/campaign-overview/campaign-overview-screen.tsx", "loadClientCampaignsView", "Campaign list narrative adapter usage");
  ensureContains("apps/web-console/src/features/client/reports/reports-list-screen.tsx", "loadClientReportsListView", "Report list summary-first adapter usage");
  ensureContains("apps/web-console/src/features/client/reports/report-detail-screen.tsx", "buildClientReportStory", "Report detail storytelling layer");
  ensureContains("apps/web-console/src/features/client/handoffs/handoff-log-screen.tsx", "HandoffTimelineCard", "Handoff milestones presentation");

  console.log("step62-client-transparency-portal-refinement-and-reporting-storytelling:ok", {
    requiredFiles: requiredFiles.length,
    verified: [
      "client_home_storytelling",
      "campaign_confidence_view",
      "reports_summary_first",
      "handoff_milestone_framing",
      "client_portal_view_models"
    ]
  });
}

main();

