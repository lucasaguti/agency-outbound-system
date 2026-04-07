/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");
const { assertSafeRuntimeTarget } = require("./shared/env");
const { resolveRunRoot, ensureDir, writeJson, writeText, readJson } = require("./shared/evidence");
const { summarizeRun } = require("./shared/result-contract");

const STEP = "step79";

function parseArgs() {
  const args = process.argv.slice(2);
  const runId = args.find((arg) => arg.startsWith("--run-id="))?.split("=")[1] ?? process.env.RUNTIME_EVIDENCE_RUN_ID ?? null;
  const manifest = args.find((arg) => arg.startsWith("--manifest="))?.split("=")[1] ?? null;
  return { runId, manifestPath: manifest };
}

function inferRunIdFromManifest(manifestPath) {
  if (!manifestPath) return null;
  const normalized = path.resolve(process.cwd(), manifestPath).split(path.sep);
  const markerIndex = normalized.lastIndexOf("runtime-validation");
  if (markerIndex < 0 || markerIndex + 1 >= normalized.length) return null;
  return normalized[markerIndex + 1] || null;
}

function resolveLatestRunId() {
  const root = path.join(process.cwd(), "artifacts", "runtime-validation");
  if (!fs.existsSync(root)) return null;
  const dirs = fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const full = path.join(root, entry.name);
      const stat = fs.statSync(full);
      return {
        name: entry.name,
        mtimeMs: stat.mtimeMs
      };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
  return dirs[0]?.name ?? null;
}

function readJsonIfExists(filePath) {
  if (!filePath || !fs.existsSync(filePath)) {
    return null;
  }
  try {
    return readJson(filePath);
  } catch {
    return null;
  }
}

function findWarningMetaFromDetails(details, reasonCode) {
  if (!details || typeof details !== "object") {
    return null;
  }

  const map = details.warningOwners;
  if (map && typeof map === "object") {
    const byReason = map[reasonCode];
    if (byReason && typeof byReason === "object") {
      return {
        owner: typeof byReason.owner === "string" ? byReason.owner : null,
        remediationEta: typeof byReason.remediationEta === "string" ? byReason.remediationEta : null,
        source: "inline_warningOwners"
      };
    }
  }

  if (Array.isArray(details.warningMetadata)) {
    const match = details.warningMetadata.find((entry) => String(entry?.reasonCode ?? "") === reasonCode);
    if (match) {
      return {
        owner: typeof match.owner === "string" ? match.owner : null,
        remediationEta: typeof match.remediationEta === "string" ? match.remediationEta : null,
        source: "inline_warningMetadata"
      };
    }
  }

  return null;
}

function collectDomainResults(manifest) {
  const results = [];
  const seen = new Set();

  for (const domain of manifest.domains ?? []) {
    for (const script of domain.scripts ?? []) {
      const key = `${domain.domain}:${script.suiteName}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const summaryPath = path.join(process.cwd(), script.artifactDir, "summary.json");
      const checksPath = path.join(process.cwd(), script.artifactDir, "checks.json");
      const resultContractPath = path.join(process.cwd(), script.artifactDir, "result-contract.json");

      results.push({
        domain: domain.domain,
        domainDescription: domain.description,
        scriptName: script.name,
        suiteName: script.suiteName,
        exitCode: script.exitCode,
        artifactDir: script.artifactDir,
        summaryPath,
        checksPath,
        resultContractPath,
        summary: readJsonIfExists(summaryPath),
        checks: readJsonIfExists(checksPath),
        resultContract: readJsonIfExists(resultContractPath)
      });
    }
  }

  return results;
}

function main() {
  const target = assertSafeRuntimeTarget({ requireLiveApproval: true });
  const { runId: rawRunId, manifestPath } = parseArgs();
  const runId = rawRunId ?? inferRunIdFromManifest(manifestPath) ?? resolveLatestRunId();
  if (!runId) {
    throw new Error("Unable to resolve runId; provide --run-id or --manifest, or ensure runtime-validation artifacts exist");
  }
  const runRoot = resolveRunRoot(runId);
  const outputDir = path.join(runRoot, STEP, "go-no-go-summary");
  ensureDir(outputDir);

  const resolvedManifestPath = manifestPath
    ? path.resolve(process.cwd(), manifestPath)
    : path.join(runRoot, STEP, "cross-component-runtime-validation", "bundle-manifest.json");
  const manifest = readJsonIfExists(resolvedManifestPath);
  if (!manifest) {
    throw new Error(`Missing or unreadable bundle manifest: ${resolvedManifestPath}`);
  }

  const fallbackPath = path.join(process.cwd(), "docs", "operations", "runtime-go-no-go-warning-owners.json");
  const fallbackRegistry = readJsonIfExists(fallbackPath) ?? {};

  const domainResults = collectDomainResults(manifest);
  const rolledUpContracts = [];
  const missingEvidence = [];
  const warningReasonCodes = new Map();

  for (const domain of domainResults) {
    if (domain.exitCode !== 0) {
      rolledUpContracts.push({
        status: "fail",
        classification: "blocking",
        component: domain.domain,
        testName: domain.scriptName,
        reasonCodes: ["runtime_script_failed"],
        evidencePaths: [domain.summaryPath],
        startedAt: new Date().toISOString(),
        finishedAt: new Date().toISOString(),
        summary: `runtime script exited ${domain.exitCode}`,
        details: { suiteName: domain.suiteName, artifactDir: domain.artifactDir }
      });
    }

    if (!domain.summary || !domain.checks || !domain.resultContract) {
      missingEvidence.push({
        domain: domain.domain,
        scriptName: domain.scriptName,
        suiteName: domain.suiteName,
        missing: {
          summary: !domain.summary,
          checks: !domain.checks,
          resultContract: !domain.resultContract
        }
      });
      continue;
    }

    for (const entry of domain.resultContract) {
      rolledUpContracts.push(entry);
      if (String(entry.status) === "warn") {
        const reasonCodes = Array.isArray(entry.reasonCodes) ? entry.reasonCodes : ["warning_without_reason_code"];
        for (const reasonCodeValue of reasonCodes) {
          const reasonCode = String(reasonCodeValue || "warning_without_reason_code");
          if (!warningReasonCodes.has(reasonCode)) {
            warningReasonCodes.set(reasonCode, {
              reasonCode,
              occurrences: 0,
              samples: [],
              owner: null,
              remediationEta: null,
              metadataSource: null
            });
          }
          const item = warningReasonCodes.get(reasonCode);
          item.occurrences += 1;
          item.samples.push({
            domain: domain.domain,
            scriptName: domain.scriptName,
            testName: entry.testName
          });

          const checkMatch = Array.isArray(domain.checks)
            ? domain.checks.find((check) => String(check?.checkId ?? "") === String(entry.testName ?? ""))
            : null;
          const inlineMeta = findWarningMetaFromDetails(checkMatch?.details, reasonCode);
          const fallbackMeta = fallbackRegistry?.reasonCodes?.[reasonCode];

          const owner = inlineMeta?.owner ?? (typeof fallbackMeta?.owner === "string" ? fallbackMeta.owner : null);
          const remediationEta =
            inlineMeta?.remediationEta ??
            (typeof fallbackMeta?.remediationEta === "string" ? fallbackMeta.remediationEta : null);
          const metadataSource = inlineMeta?.source ?? (fallbackMeta ? "fallback_registry" : null);

          if (!item.owner && owner) item.owner = owner;
          if (!item.remediationEta && remediationEta) item.remediationEta = remediationEta;
          if (!item.metadataSource && metadataSource) item.metadataSource = metadataSource;
        }
      }
    }
  }

  if (missingEvidence.length > 0) {
    rolledUpContracts.push({
      status: "fail",
      classification: "blocking",
      component: "evidence_archive",
      testName: "step79-evidence-archive-completeness",
      reasonCodes: ["step79_evidence_bundle_incomplete"],
      evidencePaths: [resolvedManifestPath],
      startedAt: new Date().toISOString(),
      finishedAt: new Date().toISOString(),
      summary: "one or more domain suites are missing summary/check/result-contract artifacts",
      details: { missingEvidence }
    });
  }

  const warningMetadata = Array.from(warningReasonCodes.values()).map((entry) => ({
    ...entry,
    samples: entry.samples.slice(0, 10)
  }));

  const warningMetadataGaps = warningMetadata.filter((entry) => !entry.owner || !entry.remediationEta);
  if (warningMetadataGaps.length > 0) {
    rolledUpContracts.push({
      status: "fail",
      classification: "blocking",
      component: "go_no_go_policy",
      testName: "step79-warning-owner-eta-policy",
      reasonCodes: ["warning_owner_or_eta_missing"],
      evidencePaths: [fallbackPath, resolvedManifestPath],
      startedAt: new Date().toISOString(),
      finishedAt: new Date().toISOString(),
      summary: "warning reason code metadata missing owner and/or remediation ETA",
      details: { warningMetadataGaps }
    });
  }

  const rollup = summarizeRun(rolledUpContracts);
  const status = rollup.counts.blockingFail > 0 ? "no_go" : "go";

  const payload = {
    runId,
    step: STEP,
    generatedAt: new Date().toISOString(),
    environment: target.environment,
    apiBase: target.apiBase,
    commitSha: target.commitSha,
    manifestPath: path.relative(process.cwd(), resolvedManifestPath),
    status,
    rollup,
    warningMetadata,
    warningMetadataPolicy: {
      mode: "inline_then_fallback",
      fallbackRegistryPath: path.relative(process.cwd(), fallbackPath),
      missingWarningMetadataCount: warningMetadataGaps.length
    },
    domains: (manifest.domains ?? []).map((domain) => ({
      domain: domain.domain,
      description: domain.description,
      status: domain.status
    })),
    results: rolledUpContracts
  };

  const summaryJsonPath = path.join(outputDir, "go-no-go-summary.json");
  const summaryMdPath = path.join(outputDir, "go-no-go-summary.md");
  writeJson(summaryJsonPath, payload, { redact: true });

  const lines = [
    "# Step 79 Go/No-Go Summary",
    "",
    `- runId: ${runId}`,
    `- status: ${status.toUpperCase()}`,
    `- environment: ${target.environment}`,
    `- apiBase: ${target.apiBase}`,
    `- commitSha: ${target.commitSha}`,
    `- blockingFail: ${rollup.counts.blockingFail}`,
    `- warn: ${rollup.counts.warn}`,
    `- fail: ${rollup.counts.fail}`,
    "",
    "## Cross-component domains",
    ""
  ];
  for (const domain of manifest.domains ?? []) {
    lines.push(`- ${domain.domain}: ${domain.status}`);
  }

  lines.push("", "## Warning metadata", "");
  if (warningMetadata.length === 0) {
    lines.push("- no warnings observed");
  } else {
    for (const item of warningMetadata) {
      lines.push(
        `- ${item.reasonCode}: owner=${item.owner ?? "MISSING"}, remediationEta=${item.remediationEta ?? "MISSING"}, source=${item.metadataSource ?? "none"}, occurrences=${item.occurrences}`
      );
    }
  }

  lines.push(
    "",
    "## Policy gates",
    "",
    `- no blocking failures: ${rollup.counts.blockingFail === 0 ? "PASS" : "FAIL"}`,
    `- warning owner/ETA completeness: ${warningMetadataGaps.length === 0 ? "PASS" : "FAIL"}`,
    `- evidence archive completeness: ${missingEvidence.length === 0 ? "PASS" : "FAIL"}`
  );

  writeText(summaryMdPath, `${lines.join("\n")}\n`);

  console.log("step79-go-no-go-summary:complete", {
    runId,
    status,
    summaryJsonPath: path.relative(process.cwd(), summaryJsonPath),
    summaryMdPath: path.relative(process.cwd(), summaryMdPath)
  });

  process.exitCode = status === "go" ? 0 : 1;
}

main();

