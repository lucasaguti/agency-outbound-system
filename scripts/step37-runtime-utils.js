/* eslint-disable no-console */
const path = require("node:path");
const { assertSafeRuntimeTarget } = require("./runtime/shared/env");
const { request, unwrapOrThrow, login: sharedLogin } = require("./runtime/shared/api");
const {
  nowIso,
  resolveRunId,
  resolveEvidenceDir,
  writeJson,
  writeText,
  readJson,
  ensureDir
} = require("./runtime/shared/evidence");
const { createResult, summarizeRun, writeRunSummary } = require("./runtime/shared/result-contract");

const TARGET = assertSafeRuntimeTarget({ requireLiveApproval: true });
const API_BASE = TARGET.apiBase;
const EVIDENCE_ENV = TARGET.environment;
const COMMIT_SHA = TARGET.commitSha;

function runId(prefix = "runtime") {
  return resolveRunId(prefix);
}

function createContext(suiteName) {
  const id = runId(suiteName);
  const { runRoot, evidenceDir } = resolveEvidenceDir({
    runId: id,
    step: "step37",
    testName: suiteName
  });
  const runDir = runRoot;
  const artifactDir = evidenceDir;

  const context = {
    suiteName,
    runId: id,
    runDir,
    environment: EVIDENCE_ENV,
    commitSha: COMMIT_SHA,
    apiBase: API_BASE,
    artifactDir,
    startedAt: nowIso(),
    checks: []
  };

  writeJson(path.join(runDir, "meta.json"), {
    runId: context.runId,
    environment: context.environment,
    commitSha: context.commitSha,
    apiBase: context.apiBase,
    startedAt: context.startedAt
  });

  writeJson(path.join(artifactDir, "meta.json"), {
    runId: context.runId,
    suiteName,
    environment: context.environment,
    commitSha: context.commitSha,
    apiBase: context.apiBase,
    startedAt: context.startedAt
  });

  return context;
}

async function req(pathname, options = {}) {
  return request(API_BASE, pathname, options);
}

function unwrap(res, label) {
  return unwrapOrThrow(res, label);
}

async function login(principalType, email, password) {
  return sharedLogin(API_BASE, principalType, email, password);
}

function toClassification(def) {
  const severity = String(def?.severity ?? "").toLowerCase();
  return severity.includes("critical") || severity.includes("blocking") ? "blocking" : "non_blocking";
}

function toReasonCodes(reasonCode) {
  if (!reasonCode) return [];
  return [String(reasonCode)];
}

function blockedCheck(ctx, def, reasonCode, summary, recommendedAction, evidence = {}) {
  const startedAt = nowIso();
  const completedAt = nowIso();
  const entry = {
    checkId: def.checkId,
    area: def.area,
    requirement: def.requirement,
    status: "blocked",
    classification: "non_blocking",
    startedAt,
    completedAt,
    environment: ctx.environment,
    serviceTargets: def.serviceTargets ?? [],
    summary,
    reasonCode,
    evidenceFiles: def.evidenceFiles ?? [],
    severity: def.severity,
    recommendedAction,
    ...evidence
  };
  ctx.checks.push(entry);
  return entry;
}

async function runCheck(ctx, def, fn) {
  const startedAt = nowIso();
  try {
    const result = await fn();
    const completedAt = nowIso();
    const mappedStatus = result?.status === "passed" ? "pass" : result?.status === "warning" ? "warn" : "fail";
    const entry = {
      checkId: def.checkId,
      area: def.area,
      requirement: def.requirement,
      status: result?.status ?? "passed",
      classification: toClassification(def),
      startedAt,
      completedAt,
      environment: ctx.environment,
      serviceTargets: def.serviceTargets ?? [],
      summary: result?.summary ?? "ok",
      reasonCode: result?.reasonCode ?? null,
      evidenceFiles: result?.evidenceFiles ?? def.evidenceFiles ?? [],
      severity: def.severity,
      recommendedAction: result?.recommendedAction ?? def.recommendedAction ?? "",
      details: result?.details ?? null
    };
    entry.resultContract = createResult({
      status: mappedStatus,
      classification: entry.classification,
      component: entry.area,
      testName: entry.checkId,
      reasonCodes: toReasonCodes(entry.reasonCode),
      evidencePaths: entry.evidenceFiles,
      startedAt,
      finishedAt: completedAt,
      summary: entry.summary,
      details: entry.details
    });
    ctx.checks.push(entry);
    return entry;
  } catch (error) {
    const completedAt = nowIso();
    const entry = {
      checkId: def.checkId,
      area: def.area,
      requirement: def.requirement,
      status: "failed",
      classification: toClassification(def),
      startedAt,
      completedAt,
      environment: ctx.environment,
      serviceTargets: def.serviceTargets ?? [],
      summary: error instanceof Error ? error.message : "failed",
      reasonCode: def.failureReasonCode ?? "runtime_check_failed",
      evidenceFiles: def.evidenceFiles ?? [],
      severity: def.severity,
      recommendedAction: def.recommendedAction ?? "",
      details: {
          error: error instanceof Error ? error.stack ?? error.message : String(error)
        }
    };
    entry.resultContract = createResult({
      status: "fail",
      classification: entry.classification,
      component: entry.area,
      testName: entry.checkId,
      reasonCodes: toReasonCodes(entry.reasonCode),
      evidencePaths: entry.evidenceFiles,
      startedAt,
      finishedAt: completedAt,
      summary: entry.summary,
      details: entry.details
    });
    ctx.checks.push(entry);
    return entry;
  }
}

function finalize(ctx) {
  const completedAt = nowIso();
  const counts = {
    passed: ctx.checks.filter((check) => check.status === "passed").length,
    warning: ctx.checks.filter((check) => check.status === "warning").length,
    failed: ctx.checks.filter((check) => check.status === "failed").length,
    blocked: ctx.checks.filter((check) => check.status === "blocked").length
  };

  const blockingFailed = ctx.checks.some(
    (check) => check.status === "failed" && ["Critical", "Blocking"].includes(String(check.severity))
  );
  const normalizedResults = ctx.checks
    .filter((check) => check.status !== "blocked")
    .map((check) =>
      check.resultContract ??
      createResult({
        status: check.status === "passed" ? "pass" : check.status === "warning" ? "warn" : "fail",
        classification: check.classification ?? toClassification(check),
        component: check.area,
        testName: check.checkId,
        reasonCodes: toReasonCodes(check.reasonCode),
        evidencePaths: check.evidenceFiles,
        startedAt: check.startedAt,
        finishedAt: check.completedAt,
        summary: check.summary,
        details: check.details
      })
    );
  const runSummary = summarizeRun(normalizedResults);

  const summary = {
    runId: ctx.runId,
    suiteName: ctx.suiteName,
    environment: ctx.environment,
    commitSha: ctx.commitSha,
    apiBase: ctx.apiBase,
    startedAt: ctx.startedAt,
    completedAt,
    counts,
    contractCounts: runSummary.counts,
    contractStatus: runSummary.runStatus,
    status: blockingFailed ? "failed" : counts.failed > 0 ? "warning" : "passed",
    checks: ctx.checks
  };

  writeJson(path.join(ctx.artifactDir, "summary.json"), summary, { redact: true });
  writeJson(path.join(ctx.artifactDir, "checks.json"), ctx.checks);
  writeJson(path.join(ctx.artifactDir, "result-contract.json"), normalizedResults, { redact: true });
  writeRunSummary(ctx.artifactDir, {
    runId: ctx.runId,
    status: runSummary.runStatus,
    environment: ctx.environment,
    target: ctx.apiBase,
    startedAt: ctx.startedAt,
    finishedAt: completedAt,
    counts: runSummary.counts,
    results: normalizedResults
  });
  writeText(
    path.join(ctx.artifactDir, "summary.md"),
    `# Runtime Validation Summary\n\n- runId: ${summary.runId}\n- suite: ${summary.suiteName}\n- environment: ${summary.environment}\n- status: ${summary.status}\n- passed: ${counts.passed}\n- warning: ${counts.warning}\n- failed: ${counts.failed}\n- blocked: ${counts.blocked}\n`
  );

  console.log(`${ctx.suiteName}:summary`, {
    runId: summary.runId,
    status: summary.status,
    counts
  });

  return {
    summary,
    exitCode: blockingFailed ? 1 : 0
  };
}

module.exports = {
  API_BASE,
  createContext,
  req,
  unwrap,
  login,
  runCheck,
  blockedCheck,
  readJson,
  writeJson,
  finalize
};

