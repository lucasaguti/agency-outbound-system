/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

const API_BASE = process.env.API_BASE ?? "http://localhost:4000/api";
const EVIDENCE_ENV = process.env.RUNTIME_EVIDENCE_ENV ?? "local";
const COMMIT_SHA = process.env.RUNTIME_EVIDENCE_COMMIT_SHA ?? process.env.GIT_COMMIT_SHA ?? "unknown";

function nowIso() {
  return new Date().toISOString();
}

function runId(prefix = "runtime") {
  const override = process.env.RUNTIME_EVIDENCE_RUN_ID;
  if (override) return override;
  return `${prefix}-${nowIso().replace(/[:.]/g, "-")}`;
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeJson(filePath, value) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function writeText(filePath, value) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, value, "utf8");
}

function readJson(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw);
}

function createContext(suiteName) {
  const id = runId(suiteName);
  const runDir = path.join(process.cwd(), "artifacts", "runtime-validation", id);
  const artifactDir = path.join(runDir, suiteName);
  ensureDir(artifactDir);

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
  const response = await fetch(`${API_BASE}${pathname}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers ?? {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  return {
    ok: response.ok,
    status: response.status,
    requestId: response.headers.get("x-request-id") ?? null,
    text,
    json
  };
}

function unwrap(res, label) {
  if (!res.ok) {
    throw new Error(`${label} failed (${res.status}): ${res.text || JSON.stringify(res.json)}`);
  }
  return res.json?.data ?? res.json;
}

async function login(principalType, email, password) {
  const response = await req("/auth/login", {
    method: "POST",
    body: { principalType, email, password }
  });
  const data = unwrap(response, `login ${principalType}:${email}`);
  if (typeof data?.accessToken !== "string") {
    throw new Error(`missing access token for ${email}`);
  }
  return data.accessToken;
}

function blockedCheck(ctx, def, reasonCode, summary, recommendedAction, evidence = {}) {
  const startedAt = nowIso();
  const completedAt = nowIso();
  const entry = {
    checkId: def.checkId,
    area: def.area,
    requirement: def.requirement,
    status: "blocked",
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
    const entry = {
      checkId: def.checkId,
      area: def.area,
      requirement: def.requirement,
      status: result?.status ?? "passed",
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
    ctx.checks.push(entry);
    return entry;
  } catch (error) {
    const completedAt = nowIso();
    const entry = {
      checkId: def.checkId,
      area: def.area,
      requirement: def.requirement,
      status: "failed",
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

  const summary = {
    runId: ctx.runId,
    suiteName: ctx.suiteName,
    environment: ctx.environment,
    commitSha: ctx.commitSha,
    apiBase: ctx.apiBase,
    startedAt: ctx.startedAt,
    completedAt,
    counts,
    status: blockingFailed ? "failed" : counts.failed > 0 ? "warning" : "passed",
    checks: ctx.checks
  };

  writeJson(path.join(ctx.artifactDir, "summary.json"), summary);
  writeJson(path.join(ctx.artifactDir, "checks.json"), ctx.checks);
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

