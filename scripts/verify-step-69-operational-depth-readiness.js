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
  const sharedPrimitive = "apps/web-console/src/components/data-ops/empty-state-panel.tsx";
  ensureExists(sharedPrimitive);
  [
    "no_data_yet",
    "awaiting_first_run",
    "read_only_canary",
    "feature_not_enabled",
    "degraded_dependency",
    "insufficient_permissions",
    "whyNow",
    "whatChangesNext",
    "nextSteps"
  ].forEach((token) => ensureContains(sharedPrimitive, token, `taxonomy token ${token}`));

  const targetScreens = [
    "apps/web-console/src/features/llm-control-plane/llm-control-plane-screen.tsx",
    "apps/web-console/src/features/campaign-economics/campaign-economics-screen.tsx",
    "apps/web-console/src/features/campaign-economics/campaign-economics-snapshot-detail-screen.tsx",
    "apps/web-console/src/features/client/reports/reports-list-screen.tsx",
    "apps/web-console/src/features/client/reports/report-detail-screen.tsx",
    "apps/web-console/src/features/client/handoffs/handoff-log-screen.tsx",
    "apps/web-console/src/components/system-operations/preflight-run-panel.tsx",
    "apps/web-console/src/components/system-operations/preflight-history-table.tsx",
    "apps/web-console/src/components/system-operations/preflight-evidence-timeline.tsx",
    "apps/web-console/src/features/admin/campaigns/campaign-detail-screen.tsx"
  ];

  targetScreens.forEach((file) => {
    ensureExists(file);
    ensureContains(file, "EmptyStatePanel", "operational-state panel adoption");
    ensureContains(file, "whyNow", "operational why-now messaging");
    ensureContains(file, "whatChangesNext", "operational what-changes-next messaging");
  });

  const plan = "plans/step69-operational-depth-readiness.md";
  ensureExists(plan);
  ensureContains(plan, "Operational Depth", "step title");

  console.log("verify-step-69-operational-depth-readiness:ok", {
    verified: [sharedPrimitive, ...targetScreens, plan]
  });
}

main();

