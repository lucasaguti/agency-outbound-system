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
  const taxonomy = "apps/web-console/src/lib/observability/runtime-state-taxonomy.ts";
  const highlighting = "apps/web-console/src/lib/observability/change-highlighting.ts";
  const summaryCards = "apps/web-console/src/components/observability/system-ops-summary-cards.tsx";
  const incidentsPanel = "apps/web-console/src/components/observability/active-incidents-panel.tsx";
  const badge = "apps/web-console/src/components/observability/health-status-badge.tsx";
  const screen = "apps/web-console/src/features/system-operations/system-operations-screen.tsx";

  [taxonomy, highlighting, summaryCards, incidentsPanel, badge, screen].forEach(ensureExists);

  ensureContains(taxonomy, "BacklogAgeSemanticState", "backlog age semantic type");
  ensureContains(taxonomy, '"none" | "active" | "stale-unavailable"', "required backlog age states");
  ensureContains(taxonomy, "PanelTrustState", "panel trust taxonomy");
  ensureContains(taxonomy, "healthy-current", "healthy and current state");
  ensureContains(taxonomy, "degraded-current", "degraded but current state");
  ensureContains(taxonomy, "healthy-stale-unavailable", "healthy but stale-unavailable state");
  ensureContains(taxonomy, "degraded-stale-unavailable", "degraded and stale-unavailable state");

  ensureContains(highlighting, "DEFAULT_CHANGE_HIGHLIGHT_DWELL_MS = 30_000", "30s default highlight dwell");
  ensureContains(highlighting, "buildMetricHighlights", "metric diff helper");
  ensureContains(highlighting, "toActiveHighlights", "dwell expiry filtering");

  ensureContains(summaryCards, "Backlog age state", "backlog state card copy");
  ensureContains(summaryCards, "Why you see this", "why-you-see-this copy");
  ensureContains(summaryCards, "What changes next", "what-changes-next copy");
  ensureContains(summaryCards, "Changed at", "change metadata rendering");
  ensureContains(summaryCards, "Direction:", "change direction rendering");
  ensureContains(summaryCards, "Trustworthy", "trust label rendering");

  ensureContains(incidentsPanel, "Active incidents", "active incidents section title");
  ensureContains(incidentsPanel, "Open related panel", "incident quick action panel");
  ensureContains(incidentsPanel, "Open timeline", "incident quick action timeline");
  ensureContains(incidentsPanel, "Open preflight", "incident quick action preflight");

  ensureContains(badge, "Why you see this", "badge explanatory copy");
  ensureContains(badge, "What changes next", "badge forward-action copy");
  ensureContains(badge, "stale-unavailable", "stale-unavailable wording");

  ensureContains(screen, "ActiveIncidentsPanel", "active incidents placement in system operations screen");
  ensureContains(screen, "SystemOpsSummaryCards", "summary cards placement in system operations screen");

  ensureContains("docs/operations/runtime-validation-matrix.md", "step82:runtime-ui-backlog-age-state-semantics-active-incidents-and-change-highlights", "step82 command in runtime matrix");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME82-BACKLOG-001", "step82 backlog matrix row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME82-INCIDENTS-001", "step82 incidents matrix row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME82-HIGHLIGHTS-001", "step82 highlights matrix row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME82-COPY-001", "step82 copy matrix row");

  ensureContains("package.json", "step82:runtime-ui-backlog-age-state-semantics-active-incidents-and-change-highlights", "step82 script wiring");
  ensureContains(
    "package.json",
    "verify:step82-runtime-ui-backlog-age-state-semantics-active-incidents-and-change-highlights",
    "step82 verifier wiring"
  );

  console.log("verify-step-82-runtime-ui-backlog-age-state-semantics-active-incidents-and-change-highlights:ok", {
    verified: [taxonomy, highlighting, summaryCards, incidentsPanel, badge, screen, "docs/operations/runtime-validation-matrix.md", "package.json"]
  });
}

main();

