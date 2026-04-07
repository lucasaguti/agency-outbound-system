/* eslint-disable no-console */
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const { assertSafeRuntimeTarget } = require("./runtime/shared/env");
const { resolveRunId, resolveRunRoot, ensureDir, writeJson, writeText } = require("./runtime/shared/evidence");

const STEP = "step79";

const DOMAINS = [
  {
    domain: "scheduler_worker_db_loop",
    description: "API -> Redis -> Scheduler -> Worker -> DB handoff validation",
    scripts: [
      {
        name: "step74:runtime-liveness-regression",
        script: "scripts/step74-runtime-liveness-regression.js",
        suiteName: "step74-runtime-liveness-regression"
      },
      {
        name: "step74:queue-scheduler-regression",
        script: "scripts/step74-queue-scheduler-regression.js",
        suiteName: "step74-queue-scheduler-regression"
      },
      {
        name: "step77:llm-assist-review-runtime-smoke",
        script: "scripts/step77-llm-assist-review-runtime-smoke.js",
        suiteName: "step77-llm-assist-review-runtime-smoke"
      }
    ]
  },
  {
    domain: "storage_persistence_loop",
    description: "API -> object storage -> report/composition persistence validation",
    scripts: [
      {
        name: "step75:runtime-weekly-report-smoke",
        script: "scripts/step75-runtime-weekly-report-smoke.js",
        suiteName: "step75-runtime-weekly-report-smoke"
      },
      {
        name: "step75:weekly-report-replay-smoke",
        script: "scripts/step75-weekly-report-replay-smoke.js",
        suiteName: "step75-weekly-report-replay-smoke"
      }
    ]
  },
  {
    domain: "internal_protected_endpoint_loop",
    description: "Worker-authenticated protected callback paths enforce token boundaries",
    scripts: [
      {
        name: "step74:worker-internal-callback-smoke",
        script: "scripts/step74-worker-internal-callback-smoke.js",
        suiteName: "step74-worker-internal-callback-smoke"
      }
    ]
  },
  {
    domain: "send_webhook_safety_loop",
    description: "API -> SendGrid -> webhook feedback -> campaign safety controls",
    scripts: [
      {
        name: "step76:sendgrid-webhook-feedback-smoke",
        script: "scripts/step76-sendgrid-webhook-feedback-smoke.js",
        suiteName: "step76-sendgrid-webhook-feedback-smoke"
      }
    ]
  },
  {
    domain: "ui_api_contract_loop",
    description: "UI -> API health/reason-code contract parity for observability surfaces",
    scripts: [
      {
        name: "step78:web-console-observability-smoke",
        script: "scripts/step78-web-console-observability-smoke.js",
        suiteName: "step78-web-console-observability-smoke"
      }
    ]
  }
];

function runNodeScript(scriptPath, runId) {
  const result = spawnSync(process.execPath, [scriptPath], {
    stdio: "inherit",
    env: {
      ...process.env,
      RUNTIME_EVIDENCE_RUN_ID: runId
    }
  });
  return result.status ?? 1;
}

function main() {
  const target = assertSafeRuntimeTarget({ requireLiveApproval: true });
  const runId = resolveRunId("runtime");
  const runRoot = resolveRunRoot(runId);
  const outputDir = path.join(runRoot, STEP, "cross-component-runtime-validation");
  ensureDir(outputDir);

  const domainResults = [];
  let hasScriptFailure = false;

  for (const domain of DOMAINS) {
    const scriptResults = [];
    for (const scriptDef of domain.scripts) {
      const scriptPath = path.join(process.cwd(), scriptDef.script);
      const exitCode = runNodeScript(scriptPath, runId);
      if (exitCode !== 0) {
        hasScriptFailure = true;
      }
      scriptResults.push({
        ...scriptDef,
        exitCode,
        artifactDir: path.join("artifacts", "runtime-validation", runId, "step37", scriptDef.suiteName)
      });
    }

    domainResults.push({
      domain: domain.domain,
      description: domain.description,
      scripts: scriptResults,
      status: scriptResults.every((entry) => entry.exitCode === 0) ? "pass" : "fail"
    });
  }

  const manifest = {
    runId,
    step: STEP,
    generatedAt: new Date().toISOString(),
    environment: target.environment,
    apiBase: target.apiBase,
    commitSha: target.commitSha,
    domains: domainResults
  };

  const manifestPath = path.join(outputDir, "bundle-manifest.json");
  writeJson(manifestPath, manifest, { redact: true });

  const goNoGoScript = path.join(process.cwd(), "scripts", "runtime", "build-go-no-go-summary.js");
  const goNoGoResult = spawnSync(process.execPath, [goNoGoScript, `--run-id=${runId}`, `--manifest=${manifestPath}`], {
    stdio: "inherit",
    env: {
      ...process.env,
      RUNTIME_EVIDENCE_RUN_ID: runId
    }
  });
  const goNoGoExitCode = goNoGoResult.status ?? 1;

  const markdown = [
    "# Step 79 Cross-Component Runtime Validation",
    "",
    `- runId: ${runId}`,
    `- environment: ${target.environment}`,
    `- apiBase: ${target.apiBase}`,
    `- commitSha: ${target.commitSha}`,
    "",
    "## Domain execution",
    ""
  ];
  for (const domain of domainResults) {
    markdown.push(`- ${domain.domain}: ${domain.status}`);
    for (const scriptEntry of domain.scripts) {
      markdown.push(`  - ${scriptEntry.name}: exit=${scriptEntry.exitCode}`);
    }
  }
  markdown.push("", `- goNoGoSummaryExitCode: ${goNoGoExitCode}`);
  writeText(path.join(outputDir, "bundle-manifest.md"), `${markdown.join("\n")}\n`);

  console.log("step79-cross-component-runtime-validation:complete", {
    runId,
    manifestPath: path.relative(process.cwd(), manifestPath),
    goNoGoExitCode
  });

  process.exitCode = hasScriptFailure || goNoGoExitCode !== 0 ? 1 : 0;
}

main();

