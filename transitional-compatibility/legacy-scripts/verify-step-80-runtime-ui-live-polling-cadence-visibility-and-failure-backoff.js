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
  const policyFile = "apps/web-console/src/lib/observability/polling-policy.ts";
  const ageFile = "apps/web-console/src/lib/observability/data-age.ts";
  const hookFile = "apps/web-console/src/hooks/useSystemOpsLivePolling.ts";
  const toolbarFile = "apps/web-console/src/components/observability/system-ops-live-toolbar.tsx";
  const screenFile = "apps/web-console/src/features/system-operations/system-operations-screen.tsx";

  [policyFile, ageFile, hookFile, toolbarFile, screenFile].forEach(ensureExists);

  ensureContains(policyFile, "resolveSystemOpsPollingPolicy", "polling policy resolver");
  ensureContains(policyFile, "document_hidden", "visibility pause logic");
  ensureContains(policyFile, "route_mismatch", "route pause logic");
  ensureContains(policyFile, "failure_backoff_tier_", "failure backoff tiers");
  ensureContains(policyFile, "10_000", "fast 10s cadence");
  ensureContains(policyFile, "30_000", "slow 30s cadence");
  ensureContains(policyFile, "60_000", "third+ failure backoff 60s");

  ensureContains(ageFile, "describeDataAge", "data-age metadata helper");
  ensureContains(ageFile, "classifyDataAge", "data-age stale classification");

  ensureContains(hookFile, "document.visibilityState", "hook visibility listener");
  ensureContains(hookFile, "usePathname", "route-presence awareness");
  ensureContains(hookFile, "consecutiveFailures", "failure counting");
  ensureContains(hookFile, "manualRefresh", "manual refresh exposure");

  ensureContains(toolbarFile, "Live updates", "live toolbar rendering");
  ensureContains(toolbarFile, "Auto", "auto mode control");
  ensureContains(toolbarFile, "Refresh now", "manual refresh button");
  ensureContains(toolbarFile, "Last updated", "header last-updated metadata");

  ensureContains(screenFile, "useSystemOpsLivePolling", "screen uses live polling hook");
  ensureContains(screenFile, "SystemOpsLiveToolbar", "screen renders live toolbar");
  ensureContains(screenFile, "Refresh metadata", "screen renders data-age metadata panel");

  ensureContains("docs/operations/runtime-validation-matrix.md", "step80:runtime-ui-live-polling-cadence-visibility-and-failure-backoff", "step80 verifier command in docs");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME80-POLLING-001", "step80 cadence matrix row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME80-POLLING-003", "step80 backoff matrix row");
  ensureContains("docs/operations/runtime-validation-matrix.md", "RUNTIME80-POLLING-004", "step80 data-age matrix row");

  ensureContains(
    "package.json",
    "verify:step80-runtime-ui-live-polling-cadence-visibility-and-failure-backoff",
    "step80 verifier package wiring"
  );

  console.log("verify-step-80-runtime-ui-live-polling-cadence-visibility-and-failure-backoff:ok", {
    verified: [policyFile, ageFile, hookFile, toolbarFile, screenFile, "docs/operations/runtime-validation-matrix.md", "package.json"]
  });
}

main();

