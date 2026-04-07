/* eslint-disable no-console */
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const { assertSafeRuntimeTarget } = require("./shared/env");
const { resolveRunId, resolveRunRoot, writeJson, writeText, ensureDir } = require("./shared/evidence");
const { summarizeRun, writeRunSummary } = require("./shared/result-contract");

const STEP = "step71";

const REGISTRY = {
  "step37:runtime-startup-smoke": {
    group: "platform_bootstrap",
    component: "runtime",
    script: path.join(process.cwd(), "scripts", "step37-runtime-startup-smoke.js")
  },
  "step37:runtime-preflight-smoke": {
    group: "system_ops",
    component: "system_ops",
    script: path.join(process.cwd(), "scripts", "step37-runtime-preflight-smoke.js")
  },
  "step37:runtime-weekly-report-smoke": {
    group: "report_pipeline",
    component: "reports",
    script: path.join(process.cwd(), "scripts", "step37-runtime-weekly-report-smoke.js")
  },
  "step37:runtime-health-truth-smoke": {
    group: "runtime_liveness",
    component: "health",
    script: path.join(process.cwd(), "scripts", "step37-runtime-health-truth-smoke.js")
  },
  "step37:runtime-rbac-smoke": {
    group: "rbac",
    component: "auth",
    script: path.join(process.cwd(), "scripts", "step37-runtime-rbac-smoke.js")
  }
};

function readArgs() {
  const args = process.argv.slice(2);
  const mode = args.find((arg) => arg.startsWith("--mode="))?.split("=")[1] ?? "full";
  const target = args.find((arg) => arg.startsWith("--target="))?.split("=")[1] ?? null;
  return { mode, target };
}

function resolveSelection(mode, target) {
  const entries = Object.entries(REGISTRY);
  if (mode === "single") {
    if (!target || !REGISTRY[target]) {
      throw new Error(`Unknown or missing --target for single mode: ${target ?? "(none)"}`);
    }
    return [[target, REGISTRY[target]]];
  }
  if (mode === "group") {
    if (!target) {
      throw new Error("Missing --target for group mode");
    }
    const selected = entries.filter(([, def]) => def.group === target);
    if (selected.length === 0) {
      throw new Error(`Unknown group target: ${target}`);
    }
    return selected;
  }
  return entries;
}

function runScript(scriptPath, runId) {
  const result = spawnSync(process.execPath, [scriptPath], {
    stdio: "inherit",
    env: {
      ...process.env,
      RUNTIME_EVIDENCE_RUN_ID: runId
    }
  });
  return result.status ?? 1;
}

function normalizeResult(entry, status) {
  return {
    status: status === 0 ? "pass" : "fail",
    classification: "blocking",
    component: entry.component,
    testName: path.basename(entry.script),
    reasonCodes: status === 0 ? [] : ["runtime_script_failed"],
    evidencePaths: [],
    startedAt: new Date().toISOString(),
    finishedAt: new Date().toISOString(),
    summary: status === 0 ? "script completed" : `script exited ${status}`
  };
}

function main() {
  const target = assertSafeRuntimeTarget({ requireLiveApproval: true });
  const { mode, target: modeTarget } = readArgs();
  const selected = resolveSelection(mode, modeTarget);
  const runId = resolveRunId("runtime");
  const runRoot = resolveRunRoot(runId);
  const outputDir = path.join(runRoot, STEP, "runtime-validation-bundle");
  ensureDir(outputDir);

  const entries = [];
  let hasBlockingFailure = false;

  for (const [name, def] of selected) {
    const status = runScript(def.script, runId);
    if (status !== 0) hasBlockingFailure = true;
    entries.push({
      name,
      group: def.group,
      script: path.relative(process.cwd(), def.script),
      exitCode: status,
      result: normalizeResult(def, status)
    });
  }

  const runSummary = summarizeRun(entries.map((entry) => entry.result));
  const payload = {
    runId,
    step: STEP,
    mode,
    target: modeTarget,
    environment: target.environment,
    apiBase: target.apiBase,
    commitSha: target.commitSha,
    startedAt: entries[0]?.result.startedAt ?? new Date().toISOString(),
    finishedAt: new Date().toISOString(),
    status: runSummary.runStatus,
    counts: runSummary.counts,
    scripts: entries
  };

  writeJson(path.join(outputDir, "bundle.json"), payload, { redact: true });
  writeRunSummary(outputDir, {
    runId,
    status: payload.status,
    environment: payload.environment,
    target: payload.apiBase,
    startedAt: payload.startedAt,
    finishedAt: payload.finishedAt,
    counts: payload.counts,
    results: entries.map((entry) => entry.result)
  });
  writeText(
    path.join(outputDir, "bundle.md"),
    `# Runtime Validation Bundle\n\n- runId: ${runId}\n- mode: ${mode}\n- target: ${modeTarget ?? "all"}\n- environment: ${target.environment}\n- apiBase: ${target.apiBase}\n- status: ${payload.status}\n`
  );

  console.log("runtime-validation-bundle:complete", {
    runId,
    mode,
    target: modeTarget,
    status: payload.status,
    executed: entries.map((entry) => ({ name: entry.name, exitCode: entry.exitCode }))
  });

  process.exitCode = hasBlockingFailure ? 1 : 0;
}

main();

