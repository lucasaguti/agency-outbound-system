/* eslint-disable no-console */
const path = require("node:path");
const { nowIso, writeJson, writeText } = require("./evidence");

const VALID_STATUS = new Set(["pass", "warn", "fail"]);
const VALID_CLASSIFICATION = new Set(["blocking", "non_blocking"]);

function normalizeStatus(status) {
  return VALID_STATUS.has(status) ? status : "fail";
}

function normalizeClassification(classification) {
  return VALID_CLASSIFICATION.has(classification) ? classification : "blocking";
}

function createResult(input) {
  return {
    status: normalizeStatus(input.status),
    classification: normalizeClassification(input.classification),
    component: String(input.component ?? "runtime"),
    testName: String(input.testName ?? "unnamed-test"),
    reasonCodes: Array.isArray(input.reasonCodes) ? input.reasonCodes.map((value) => String(value)) : [],
    evidencePaths: Array.isArray(input.evidencePaths) ? input.evidencePaths.map((value) => String(value)) : [],
    startedAt: input.startedAt ?? nowIso(),
    finishedAt: input.finishedAt ?? nowIso(),
    summary: String(input.summary ?? ""),
    details: input.details ?? null
  };
}

function summarizeRun(results) {
  const counts = {
    pass: 0,
    warn: 0,
    fail: 0,
    blockingFail: 0,
    nonBlockingFail: 0
  };

  for (const item of results) {
    const status = normalizeStatus(item.status);
    const classification = normalizeClassification(item.classification);
    counts[status] += 1;
    if (status === "fail") {
      if (classification === "blocking") counts.blockingFail += 1;
      else counts.nonBlockingFail += 1;
    }
  }

  const runStatus = counts.blockingFail > 0 ? "fail" : counts.fail > 0 || counts.warn > 0 ? "warn" : "pass";
  return {
    runStatus,
    counts
  };
}

function writeRunSummary(outputDir, payload) {
  const summaryPath = path.join(outputDir, "summary.json");
  const markdownPath = path.join(outputDir, "summary.md");

  writeJson(summaryPath, payload, { redact: true });

  const lines = [
    "# Runtime Validation Summary",
    "",
    `- runId: ${payload.runId}`,
    `- status: ${payload.status}`,
    `- environment: ${payload.environment}`,
    `- target: ${payload.target}`,
    `- startedAt: ${payload.startedAt}`,
    `- finishedAt: ${payload.finishedAt}`,
    "",
    "## Counts",
    "",
    `- pass: ${payload.counts.pass}`,
    `- warn: ${payload.counts.warn}`,
    `- fail: ${payload.counts.fail}`,
    `- blockingFail: ${payload.counts.blockingFail}`,
    `- nonBlockingFail: ${payload.counts.nonBlockingFail}`
  ];

  writeText(markdownPath, `${lines.join("\n")}\n`);
  return {
    summaryPath,
    markdownPath
  };
}

module.exports = {
  createResult,
  summarizeRun,
  writeRunSummary,
  VALID_STATUS,
  VALID_CLASSIFICATION
};

