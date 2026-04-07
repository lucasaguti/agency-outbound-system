/* eslint-disable no-console */
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
const { assertSafeRuntimeTarget } = require("./runtime/shared/env");
const { resolveRunRoot, ensureDir, writeJson, writeText } = require("./runtime/shared/evidence");

function nowIso() {
  return new Date().toISOString();
}

function resolveRunId() {
  return process.env.RUNTIME_EVIDENCE_RUN_ID ?? `runtime-${nowIso().replace(/[:.]/g, "-")}`;
}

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

function listSuiteSummaries(runDir) {
  if (!fs.existsSync(runDir)) {
    return [];
  }
  return fs
    .readdirSync(runDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const summaryPath = path.join(runDir, entry.name, "summary.json");
      if (!fs.existsSync(summaryPath)) {
        return null;
      }
      try {
        const raw = fs.readFileSync(summaryPath, "utf8");
        const json = JSON.parse(raw);
        return {
          suiteName: entry.name,
          status: json.status,
          counts: json.counts,
          summaryPath: path.relative(process.cwd(), summaryPath)
        };
      } catch {
        return {
          suiteName: entry.name,
          status: "failed",
          counts: null,
          summaryPath: path.relative(process.cwd(), summaryPath)
        };
      }
    })
    .filter(Boolean);
}

function writeBundle(runId, runDir, suites) {
  const target = assertSafeRuntimeTarget({ requireLiveApproval: true });
  const bundle = {
    runId,
    environment: target.environment,
    commitSha: target.commitSha,
    apiBase: target.apiBase,
    generatedAt: nowIso(),
    suites
  };

  const bundleJsonPath = path.join(runDir, "go-live-readiness.json");
  writeJson(bundleJsonPath, bundle, { redact: true });

  const lines = [
    "# Go-Live Runtime Readiness Bundle",
    "",
    `- runId: ${bundle.runId}`,
    `- environment: ${bundle.environment}`,
    `- commitSha: ${bundle.commitSha}`,
    `- generatedAt: ${bundle.generatedAt}`,
    "",
    "## Suite Results",
    ""
  ];

  for (const suite of suites) {
    lines.push(`- ${suite.suiteName}: ${suite.status} (${suite.summaryPath})`);
  }

  writeText(path.join(runDir, "go-live-readiness.md"), `${lines.join("\n")}\n`);
}

async function main() {
  assertSafeRuntimeTarget({ requireLiveApproval: true });
  const runId = resolveRunId();
  const runDir = resolveRunRoot(runId);
  ensureDir(runDir);

  const scripts = [
    path.join(process.cwd(), "scripts", "step37-runtime-startup-smoke.js"),
    path.join(process.cwd(), "scripts", "step37-runtime-preflight-smoke.js"),
    path.join(process.cwd(), "scripts", "step37-runtime-weekly-report-smoke.js"),
    path.join(process.cwd(), "scripts", "step37-runtime-health-truth-smoke.js"),
    path.join(process.cwd(), "scripts", "step37-runtime-rbac-smoke.js")
  ];

  let failed = false;
  for (const scriptPath of scripts) {
    const status = runNodeScript(scriptPath, runId);
    if (status !== 0) {
      failed = true;
    }
  }

  const suites = listSuiteSummaries(runDir);
  writeBundle(runId, runDir, suites);

  console.log("step37-runtime-evidence-bundle:complete", {
    runId,
    runDir: path.relative(process.cwd(), runDir),
    suites: suites.map((suite) => ({ suiteName: suite.suiteName, status: suite.status }))
  });

  process.exitCode = failed ? 1 : 0;
}

main().catch((error) => {
  console.error("step37-runtime-evidence-bundle:failed", error);
  process.exitCode = 1;
});

