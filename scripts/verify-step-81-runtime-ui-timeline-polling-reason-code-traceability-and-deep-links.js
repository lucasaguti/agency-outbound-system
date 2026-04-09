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
  const timelinePolling = "apps/web-console/src/lib/observability/timeline-polling.ts";
  const reasonRouting = "apps/web-console/src/lib/observability/reason-code-routing.ts";
  const timelinePanel = "apps/web-console/src/components/observability/runtime-timeline-panel.tsx";
  const reasonLinks = "apps/web-console/src/components/observability/reason-code-evidence-links.tsx";
  const screen = "apps/web-console/src/features/system-operations/system-operations-screen.tsx";

  [timelinePolling, reasonRouting, timelinePanel, reasonLinks, screen].forEach(ensureExists);

  ensureContains(timelinePolling, "SYSTEM_OPS_TIMELINE_POLL_INTERVAL_MS", "timeline polling interval constant");
  ensureContains(timelinePolling, "mergeTimelinePollingRows", "timeline dedupe merge helper");
  ensureContains(timelinePolling, "newItemIds", "new item detection metadata");

  ensureContains(reasonRouting, "buildReasonActions", "reason-code action resolver");
  ensureContains(reasonRouting, "open_timeline_filtered", "timeline deep-link action");
  ensureContains(reasonRouting, "copy_evidence_ids", "copy evidence action");
  ensureContains(reasonRouting, "copy_reason_code", "copy reason action");

  ensureContains(timelinePanel, "Runtime timeline", "timeline panel title");
  ensureContains(timelinePanel, "new", "new event highlighting marker");
  ensureContains(timelinePanel, "Timeline refresh degraded", "local timeline failure isolation message");

  ensureContains(reasonLinks, "Reason-code traceability", "reason-code traceability section");
  ensureContains(reasonRouting, "Open timeline filtered to this reason", "required timeline quick action");
  ensureContains(reasonRouting, "Open latest preflight run", "required preflight quick action");
  ensureContains(reasonRouting, "Copy evidence bundle IDs", "required copy evidence quick action");

  ensureContains(screen, "createObservabilityApi", "observability timeline api usage in system-ops screen");
  ensureContains(screen, "RuntimeTimelinePanel", "timeline panel wiring in system-ops screen");
  ensureContains(screen, "ReasonCodeEvidenceLinks", "reason link wiring in system-ops screen");
  ensureContains(screen, "SSE/WebSocket timeline streaming is intentionally deferred", "explicit stage B deferral note");

  ensureContains("docs/operations/runtime-validation-matrix.md", "step81:runtime-ui-timeline-polling-reason-code-traceability-and-deep-links", "step81 command in runtime matrix");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME81-TIMELINE-001", "step81 timeline polling matrix row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME81-REASON-001", "step81 reason-code mapping matrix row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME81-LINKS-001", "step81 deep-link matrix row");

  ensureContains("package.json", "step81:runtime-ui-timeline-polling-reason-code-traceability-and-deep-links", "step81 script wiring");
  ensureContains(
    "package.json",
    "verify:step81-runtime-ui-timeline-polling-reason-code-traceability-and-deep-links",
    "step81 verifier wiring"
  );

  console.log("verify-step-81-runtime-ui-timeline-polling-reason-code-traceability-and-deep-links:ok", {
    verified: [timelinePolling, reasonRouting, timelinePanel, reasonLinks, screen, "docs/operations/runtime-validation-matrix.md", "package.json"]
  });
}

main();

