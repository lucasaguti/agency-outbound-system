/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

function read(file) {
  return fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
}

function ensureExists(file) {
  if (!fs.existsSync(path.resolve(process.cwd(), file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const text = read(file);
  if (!text.includes(needle)) {
    throw new Error(`Expected ${label} in ${file}`);
  }
}

function main() {
  const sandboxModule = "services/api/src/modules/campaign-sandbox/campaign-sandbox.module.ts";
  const sandboxService = "services/api/src/modules/campaign-sandbox/campaign-sandbox.service.ts";
  const packageJson = "package.json";

  [sandboxModule, sandboxService, packageJson].forEach(ensureExists);

  ensureContains(sandboxModule, "CampaignsModule", "campaign module import for launch-check reuse");
  ensureContains(sandboxService, "campaignsService.runLaunchChecks", "launch-check reuse for sandbox runtime");
  ensureContains(sandboxService, 'dispatchMode: SANDBOX_DISPATCH_MODE_NO_DISPATCH', "no-dispatch policy persistence");

  ensureContains(sandboxService, 'artifactType: "sandbox.launch-checks"', "launch-check artifact");
  ensureContains(
    sandboxService,
    'artifactType: "sandbox.launch-checks.failed-summary"',
    "failed launch-check summary artifact"
  );
  ensureContains(
    sandboxService,
    'artifactType: "sandbox.runtime.dependency-snapshot-context"',
    "dependency snapshot artifact"
  );
  ensureContains(
    sandboxService,
    'artifactType: "sandbox.runtime.composition-eligibility-trace"',
    "composition eligibility trace artifact"
  );
  ensureContains(sandboxService, 'artifactType: "sandbox.runtime.mock-rendered-copy"', "mock rendered copy artifact");
  ensureContains(
    sandboxService,
    'artifactType: "sandbox.runtime.queue-transition-timeline"',
    "queue transition timeline artifact"
  );

  ensureContains(sandboxService, "campaign_sandbox_launch_checks_failed", "launch check failure event trace");
  ensureContains(sandboxService, "campaign_sandbox_session_started", "runtime start event trace");
  ensureContains(sandboxService, "buildFailedLaunchChecksSummary", "failed checks summary helper");
  ensureContains(sandboxService, "buildCompositionEligibilityTraces", "composition eligibility helper");
  ensureContains(sandboxService, "buildMockRenderedCopy", "mock rendered copy helper");

  ensureContains(
    packageJson,
    "step124:sandbox-no-dispatch-runtime-execution-event-trace-and-system-logging-parity",
    "step124 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step124-sandbox-no-dispatch-runtime-execution-event-trace-and-system-logging-parity",
    "verify:step124 script wiring"
  );

  console.log("verify-step-124-sandbox-no-dispatch-runtime-execution-event-trace-and-system-logging-parity:ok", {
    verified: [sandboxModule, sandboxService, packageJson]
  });
}

main();

