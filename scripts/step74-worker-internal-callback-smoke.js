/* eslint-disable no-console */
const path = require("node:path");
const { createContext, req, runCheck, writeJson, finalize } = require("./step37-runtime-utils");

const ctx = createContext("step74-worker-internal-callback-smoke");

const COMPOSITION_TOKEN = String(process.env.OUTBOUND_COMPOSITION_INTERNAL_TOKEN ?? "").trim();
const WEEKLY_TOKEN = String(process.env.WEEKLY_REPORT_INTERNAL_TOKEN ?? "").trim();
const ASSIST_TOKEN = String(process.env.LLM_EXECUTION_INTERNAL_TOKEN ?? "").trim();

const EXAMPLE_SEQUENCE_ENROLLMENT_ID = process.env.STEP74_SEQUENCE_ENROLLMENT_ID ?? "step74-observational-enrollment";
const EXAMPLE_CLIENT_ID = process.env.STEP74_CLIENT_ID ?? "step74-observational-client";
const EXAMPLE_EXECUTION_ID = process.env.STEP74_EXECUTION_ID ?? "step74-observational-execution";

function assertDenied(status, label) {
  if (status !== 401 && status !== 403) {
    throw new Error(`${label} expected 401/403, got ${status}`);
  }
}

function assertNotDenied(status, label) {
  if (status === 401 || status === 403) {
    throw new Error(`${label} should pass token auth but got ${status}`);
  }
}

async function exercise(pathname, tokenHeader, validToken, body) {
  const missing = await req(pathname, { method: "POST", body });
  const invalid = await req(pathname, {
    method: "POST",
    headers: { [tokenHeader]: "invalid-token" },
    body
  });
  const valid = await req(pathname, {
    method: "POST",
    headers: { [tokenHeader]: validToken },
    body
  });
  return { missing, invalid, valid };
}

async function main() {
  const matrixPath = path.join(ctx.artifactDir, "internal-callback-auth-matrix.json");

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME74-CALLBACK-001",
      area: "internal_callback_auth",
      requirement: "Outbound composition internal callback enforces token auth and rejects anonymous/invalid requests",
      severity: "Critical",
      serviceTargets: ["worker", "api", "composition"],
      evidenceFiles: [matrixPath],
      failureReasonCode: "composition_internal_callback_auth_broken",
      recommendedAction: "Rotate internal tokens and disable composition worker callback path until auth enforcement is restored."
    },
    async () => {
      if (!COMPOSITION_TOKEN) {
        throw new Error("OUTBOUND_COMPOSITION_INTERNAL_TOKEN missing for callback auth check");
      }

      const composition = await exercise(
        "/outbound-composition/process",
        "x-outbound-composition-token",
        COMPOSITION_TOKEN,
        { sequenceEnrollmentId: EXAMPLE_SEQUENCE_ENROLLMENT_ID, stepNumber: 1, forceRerun: false }
      );

      assertDenied(composition.missing.status, "composition callback missing token");
      assertDenied(composition.invalid.status, "composition callback invalid token");
      assertNotDenied(composition.valid.status, "composition callback valid token");

      writeJson(matrixPath, {
        composition: {
          endpoint: "/outbound-composition/process",
          tokenHeader: "x-outbound-composition-token",
          missing: composition.missing.status,
          invalid: composition.invalid.status,
          valid: composition.valid.status
        }
      });

      return {
        status: "passed",
        summary: `composition callback auth ok (missing=${composition.missing.status}, invalid=${composition.invalid.status}, valid=${composition.valid.status})`,
        evidenceFiles: [matrixPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME74-CALLBACK-002",
      area: "internal_callback_auth",
      requirement: "Weekly report internal callback enforces token auth and rejects anonymous/invalid requests",
      severity: "Critical",
      serviceTargets: ["worker", "api", "reports"],
      evidenceFiles: [matrixPath],
      failureReasonCode: "weekly_report_internal_callback_auth_broken",
      recommendedAction: "Disable weekly report worker callback and rotate weekly internal token before resuming report generation."
    },
    async () => {
      if (!WEEKLY_TOKEN) {
        throw new Error("WEEKLY_REPORT_INTERNAL_TOKEN missing for callback auth check");
      }

      const weekly = await exercise(
        "/reports/internal/weekly/process",
        "x-weekly-report-token",
        WEEKLY_TOKEN,
        {
          clientId: EXAMPLE_CLIENT_ID,
          scope: "CLIENT",
          anchorDate: new Date().toISOString(),
          generationSource: "manual",
          correlationId: `step74-${Date.now()}`,
          retryAttempt: 0,
          enqueuedAt: new Date().toISOString()
        }
      );

      assertDenied(weekly.missing.status, "weekly callback missing token");
      assertDenied(weekly.invalid.status, "weekly callback invalid token");
      assertNotDenied(weekly.valid.status, "weekly callback valid token");

      const matrix = require("./step37-runtime-utils").readJson(matrixPath, {});
      matrix.weeklyReport = {
        endpoint: "/reports/internal/weekly/process",
        tokenHeader: "x-weekly-report-token",
        missing: weekly.missing.status,
        invalid: weekly.invalid.status,
        valid: weekly.valid.status
      };
      writeJson(matrixPath, matrix);

      return {
        status: "passed",
        summary: `weekly callback auth ok (missing=${weekly.missing.status}, invalid=${weekly.invalid.status}, valid=${weekly.valid.status})`,
        evidenceFiles: [matrixPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME74-CALLBACK-003",
      area: "internal_callback_auth",
      requirement: "LLM assist internal callback enforces token auth and rejects anonymous/invalid requests",
      severity: "Critical",
      serviceTargets: ["worker", "api", "llm_assist"],
      evidenceFiles: [matrixPath],
      failureReasonCode: "assist_internal_callback_auth_broken",
      recommendedAction: "Freeze assist execution processing and rotate LLM execution token before resuming callbacks."
    },
    async () => {
      if (!ASSIST_TOKEN) {
        throw new Error("LLM_EXECUTION_INTERNAL_TOKEN missing for callback auth check");
      }

      const assist = await exercise(
        `/ingestion-llm-assist/executions/${encodeURIComponent(EXAMPLE_EXECUTION_ID)}/process`,
        "x-llm-execution-token",
        ASSIST_TOKEN,
        {}
      );

      assertDenied(assist.missing.status, "assist callback missing token");
      assertDenied(assist.invalid.status, "assist callback invalid token");
      assertNotDenied(assist.valid.status, "assist callback valid token");

      const matrix = require("./step37-runtime-utils").readJson(matrixPath, {});
      matrix.assist = {
        endpoint: `/ingestion-llm-assist/executions/${EXAMPLE_EXECUTION_ID}/process`,
        tokenHeader: "x-llm-execution-token",
        missing: assist.missing.status,
        invalid: assist.invalid.status,
        valid: assist.valid.status
      };
      writeJson(matrixPath, matrix);

      return {
        status: "passed",
        summary: `assist callback auth ok (missing=${assist.missing.status}, invalid=${assist.invalid.status}, valid=${assist.valid.status})`,
        evidenceFiles: [matrixPath]
      };
    }
  );

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step74-worker-internal-callback-smoke:failed", error);
  process.exitCode = 1;
});

