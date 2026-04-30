/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

function nowIso() {
  return new Date().toISOString();
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function sanitizeSegment(input, fallback = "unknown") {
  const value = String(input ?? "").trim();
  if (!value) return fallback;
  const normalized = value
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return normalized || fallback;
}

function resolveRunId(prefix = "runtime") {
  const override = process.env.RUNTIME_EVIDENCE_RUN_ID;
  if (override) return sanitizeSegment(override, `${prefix}-run`);
  return `${sanitizeSegment(prefix, "runtime")}-${nowIso().replace(/[:.]/g, "-")}`;
}

function resolveRunRoot(runId) {
  return path.join(process.cwd(), "artifacts", "runtime-validation", sanitizeSegment(runId, "runtime-run"));
}

function resolveEvidenceDir(input) {
  const step = sanitizeSegment(input.step, "step");
  const testName = sanitizeSegment(input.testName, "test");
  const runRoot = resolveRunRoot(input.runId);
  const evidenceDir = path.join(runRoot, step, testName);
  ensureDir(evidenceDir);
  return {
    runRoot,
    evidenceDir,
    relativeEvidenceDir: path.relative(process.cwd(), evidenceDir)
  };
}

function redactSecrets(value) {
  if (Array.isArray(value)) {
    return value.map((entry) => redactSecrets(entry));
  }
  if (!value || typeof value !== "object") {
    return value;
  }
  const record = value;
  const output = {};
  for (const [key, entry] of Object.entries(record)) {
    if (/token|password|secret|authorization|api[-_]?key/i.test(key)) {
      output[key] = "[REDACTED]";
      continue;
    }
    output[key] = redactSecrets(entry);
  }
  return output;
}

function writeJson(filePath, payload, options = {}) {
  ensureDir(path.dirname(filePath));
  const safePayload = options.redact ? redactSecrets(payload) : payload;
  fs.writeFileSync(filePath, `${JSON.stringify(safePayload, null, 2)}\n`, "utf8");
}

function writeText(filePath, value) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, String(value), "utf8");
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

module.exports = {
  nowIso,
  ensureDir,
  sanitizeSegment,
  resolveRunId,
  resolveRunRoot,
  resolveEvidenceDir,
  redactSecrets,
  writeJson,
  writeText,
  readJson
};

