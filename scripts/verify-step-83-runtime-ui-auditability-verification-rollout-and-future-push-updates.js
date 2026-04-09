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
  const pollingHook = "apps/web-console/src/hooks/useSystemOpsLivePolling.ts";
  const pollingPolicy = "apps/web-console/src/lib/observability/polling-policy.ts";
  const reasonLinks = "apps/web-console/src/components/observability/reason-code-evidence-links.tsx";
  const timelinePolling = "apps/web-console/src/lib/observability/timeline-polling.ts";
  const timelinePanel = "apps/web-console/src/components/observability/runtime-timeline-panel.tsx";
  const taxonomy = "apps/web-console/src/lib/observability/runtime-state-taxonomy.ts";
  const incidents = "apps/web-console/src/components/observability/active-incidents-panel.tsx";
  const highlighting = "apps/web-console/src/lib/observability/change-highlighting.ts";
  const matrix = "docs/operations/runtime-validation-matrix.md";
  const operatorGuide = "docs/operations/operator-system-operations-guide.md";
  const rollout = "docs/operations/runtime-ui-auditability-rollout.md";

  [pollingHook, pollingPolicy, reasonLinks, timelinePolling, timelinePanel, taxonomy, incidents, highlighting, matrix, operatorGuide, rollout].forEach(
    ensureExists
  );

  ensureContains(pollingHook, "useSystemOpsLivePolling", "adaptive polling hook export");
  ensureContains(pollingHook, "setLiveMode", "live-mode toggle wiring");
  ensureContains(pollingPolicy, '"off"', "off live mode");
  ensureContains(pollingPolicy, '"auto"', "auto live mode");
  ensureContains(pollingPolicy, '"10s"', "explicit 10s cadence mode");
  ensureContains(pollingPolicy, '"30s"', "explicit 30s cadence mode");
  ensureContains(pollingPolicy, "visibilityState", "visibility pause behavior");
  ensureContains(pollingPolicy, "onSystemRoute", "route pause behavior");

  ensureContains(reasonLinks, "Reason-code traceability", "reason-code evidence section");
  ensureContains(timelinePolling, "mergeTimelinePollingRows", "incremental timeline dedupe helper");
  ensureContains(taxonomy, '"none" | "active" | "stale-unavailable"', "backlog-age taxonomy states");
  ensureContains(incidents, "Active incidents", "active-incidents section");
  ensureContains(highlighting, "buildMetricHighlights", "change-highlighting helper");

  ensureContains(operatorGuide, "Live mode semantics (Step 83 auditability)", "step 83 operator guidance section");
  ensureContains(operatorGuide, "stale-unavailable", "stale-unavailable telemetry wording in operator docs");
  ensureContains(operatorGuide, "polling-first", "polling-first declaration in operator docs");
  ensureContains(operatorGuide, "Reason-code traceability", "evidence-link expectation in operator docs");

  ensureContains(rollout, "Stage A (current): polling-first", "rollout stage A declaration");
  ensureContains(rollout, "Stage B (deferred): SSE/WebSocket", "rollout stage B deferred declaration");
  ensureContains(rollout, "Do not partially implement Stage B", "no partial push implementation guardrail");

  ensureContains(matrix, "step83:runtime-ui-auditability-verification-rollout-and-future-push-updates", "step83 command in matrix");
  ensureContains(matrix, "RUNTIME83-VERIFY-001", "step83 verifier matrix row");
  ensureContains(matrix, "RUNTIME83-DOCS-001", "step83 docs matrix row");
  ensureContains(matrix, "RUNTIME83-STAGEB-001", "step83 stage-b deferred matrix row");

  ensureContains(
    "package.json",
    "step83:runtime-ui-auditability-verification-rollout-and-future-push-updates",
    "step83 script wiring"
  );
  ensureContains(
    "package.json",
    "verify:step83-runtime-ui-auditability-verification-rollout-and-future-push-updates",
    "step83 verifier script wiring"
  );

  console.log("verify-step-83-runtime-ui-auditability-verification-rollout-and-future-push-updates:ok", {
    verified: [pollingHook, pollingPolicy, reasonLinks, timelinePolling, timelinePanel, taxonomy, incidents, highlighting, matrix, operatorGuide, rollout, "package.json"]
  });
}

main();

