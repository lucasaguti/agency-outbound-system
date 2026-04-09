/* eslint-disable no-console */
const path = require("node:path");
const {
  createContext,
  req,
  unwrap,
  login,
  runCheck,
  writeJson,
  finalize
} = require("./step37-runtime-utils");

const OPERATOR_EMAIL = process.env.STEP77_OPERATOR_EMAIL ?? process.env.STEP73_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP77_OPERATOR_PASSWORD ?? process.env.STEP73_OPERATOR_PASSWORD ?? "OperatorPass123!";
const EXECUTION_TOKEN = String(process.env.LLM_EXECUTION_INTERNAL_TOKEN ?? "").trim();

const ctx = createContext("step77-llm-assist-review-runtime-smoke");

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(check, label, timeoutMs = 90000, intervalMs = 1250) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const result = await check();
    if (result) return result;
    await sleep(intervalMs);
  }
  throw new Error(`timed out waiting for ${label}`);
}

function assertDenied(status, label) {
  if (status !== 401 && status !== 403) {
    throw new Error(`${label} expected 401/403, got ${status}`);
  }
}

function isSettledExecution(status) {
  return ["SUCCEEDED", "REVIEW_REQUIRED", "FAILED_TERMINAL", "FAILED_RETRYABLE", "CANCELLED"].includes(String(status ?? ""));
}

async function main() {
  const authPath = path.join(ctx.artifactDir, "auth-and-prereqs.json");
  const queuePath = path.join(ctx.artifactDir, "assist-queue-execution.json");
  const callbackPath = path.join(ctx.artifactDir, "assist-callback-processing.json");
  const reviewPath = path.join(ctx.artifactDir, "review-queue-parity.json");
  const overridePath = path.join(ctx.artifactDir, "review-override-audit.json");

  let operatorToken = null;
  let targetClientId = null;
  let targetCampaignId = null;
  let targetCandidateId = null;
  let executionId = null;

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME77-AUTH-001",
      area: "assist_prereqs",
      requirement: "Operator auth and internal execution callback token are available for assist runtime checks",
      severity: "Critical",
      serviceTargets: ["auth", "ingestion_llm_assist", "worker"],
      evidenceFiles: [authPath],
      failureReasonCode: "assist_runtime_prereqs_missing",
      recommendedAction: "Restore operator credentials and LLM_EXECUTION_INTERNAL_TOKEN before running ingestion-assist runtime checks."
    },
    async () => {
      operatorToken = await login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD);
      if (!EXECUTION_TOKEN) {
        throw new Error("LLM_EXECUTION_INTERNAL_TOKEN is required for callback-processing checks");
      }

      writeJson(authPath, {
        operatorEmail: OPERATOR_EMAIL,
        operatorTokenReceived: Boolean(operatorToken),
        executionTokenPresent: Boolean(EXECUTION_TOKEN)
      });

      return {
        status: "passed",
        summary: "assist runtime auth and callback token prerequisites satisfied",
        evidenceFiles: [authPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME77-ASSIST-001",
      area: "assist_queue",
      requirement: "Assist execution is queued from contact candidate path and execution id is produced",
      severity: "Critical",
      serviceTargets: ["ingestion", "ingestion_llm_assist", "queue"],
      evidenceFiles: [queuePath],
      failureReasonCode: "assist_queue_enqueue_failed",
      recommendedAction: "Pause ingestion operations and restore assist enqueue path before proceeding with review queue operations."
    },
    async () => {
      const clients = unwrap(await req("/clients", { token: operatorToken }), "list clients for step77");
      const client = Array.isArray(clients) ? clients.find((row) => typeof row?.id === "string") ?? clients[0] : null;
      if (!client?.id) {
        throw new Error("no client available for step77 assist enqueue");
      }

      targetClientId = client.id;

      const enrollments = unwrap(
        await req(`/sequence-enrollments?limit=200`, { token: operatorToken }),
        "list sequence enrollments for step77"
      );
      const enrollment = Array.isArray(enrollments)
        ? enrollments.find(
            (row) =>
              String(row?.campaign?.clientId ?? "") === targetClientId &&
              typeof row?.campaignId === "string" &&
              row.campaignId.length > 0
          ) ?? null
        : null;
      if (!enrollment?.campaignId) {
        throw new Error(`no campaign found for client ${targetClientId} using operator-readable sequence enrollments`);
      }
      targetCampaignId = enrollment.campaignId;

      const accounts = unwrap(
        await req(`/accounts?clientId=${encodeURIComponent(targetClientId)}&limit=10`, { token: operatorToken }),
        "list accounts for step77"
      );
      const account = Array.isArray(accounts) ? accounts.find((row) => typeof row?.id === "string") ?? accounts[0] : null;
      if (!account?.id) {
        throw new Error("no account available for contact-discovery assist setup");
      }

      const discoveryRun = unwrap(
        await req("/contact-discovery/runs", {
          method: "POST",
          token: operatorToken,
          body: {
            clientId: targetClientId,
            campaignId: targetCampaignId,
            accountIds: [account.id],
            limitPerAccount: 2,
            dryRun: false,
            enrichmentSource: "mock_contact_enrichment",
            emailVerificationSource: "mock_email_verification"
          }
        }),
        "create contact-discovery run for assist"
      );

      const candidates = unwrap(
        await req(`/contact-discovery/runs/${encodeURIComponent(discoveryRun.id)}/candidates?limit=200`, { token: operatorToken }),
        "list contact-discovery candidates for assist"
      );
      const target = Array.isArray(candidates)
        ? candidates.find((row) => typeof row?.id === "string" && String(row?.clientId ?? "") === targetClientId) ?? candidates[0]
        : null;
      if (!target?.id) {
        throw new Error("unable to resolve contact candidate for assist run");
      }

      targetCandidateId = target.id;

      const runAssist = unwrap(
        await req(`/ingestion-llm-assist/contact-candidates/${encodeURIComponent(targetCandidateId)}/run`, {
          method: "POST",
          token: operatorToken,
          body: { dryRun: false }
        }),
        "run contact llm assist"
      );
      executionId = runAssist?.executionId ?? null;
      if (typeof executionId !== "string" || executionId.length === 0) {
        throw new Error("assist run response missing executionId");
      }

      writeJson(queuePath, {
        targetClientId,
        targetCampaignId,
        targetCandidateId,
        executionId,
        assistRunId: runAssist?.assistRunId ?? null,
        status: runAssist?.status ?? null,
        queued: runAssist?.queued ?? null
      });

      return {
        status: "passed",
        summary: `assist execution queued (candidate=${targetCandidateId}, execution=${executionId})`,
        evidenceFiles: [queuePath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME77-CALLBACK-001",
      area: "assist_callback",
      requirement: "Execution callback enforces token auth and processes queued execution to settled status",
      severity: "Critical",
      serviceTargets: ["ingestion_llm_assist", "worker", "queue"],
      evidenceFiles: [callbackPath],
      failureReasonCode: "assist_callback_processing_failed",
      recommendedAction: "Pause ingestion automation and restore callback auth + execution processing path before resuming assist operations."
    },
    async () => {
      if (!executionId) {
        throw new Error("executionId unavailable for callback-processing checks");
      }

      const endpoint = `/ingestion-llm-assist/executions/${encodeURIComponent(executionId)}/process`;
      const missing = await req(endpoint, { method: "POST", body: {} });
      const invalid = await req(endpoint, { method: "POST", headers: { "x-llm-execution-token": "invalid-token" }, body: {} });
      const valid = await req(endpoint, { method: "POST", headers: { "x-llm-execution-token": EXECUTION_TOKEN }, body: {} });

      assertDenied(missing.status, "assist callback missing token");
      assertDenied(invalid.status, "assist callback invalid token");
      if (valid.status === 401 || valid.status === 403) {
        throw new Error(`assist callback valid token unexpectedly denied (${valid.status})`);
      }

      const settled = await waitFor(async () => {
        const execution = unwrap(
          await req(`/ingestion-llm-assist/executions/${encodeURIComponent(executionId)}`, { token: operatorToken }),
          "get assist execution status"
        );
        return isSettledExecution(execution?.status) ? execution : null;
      }, `assist execution ${executionId} settled status`);

      writeJson(callbackPath, {
        endpoint,
        executionId,
        authMatrix: {
          missing: missing.status,
          invalid: invalid.status,
          valid: valid.status
        },
        settledStatus: settled?.status ?? null,
        failureClass: settled?.failureClass ?? null,
        reviewRequiredReason: settled?.reviewRequiredReason ?? null,
        providerResponseId: settled?.providerResponseId ?? null
      });

      return {
        status: "passed",
        summary: `assist callback auth+processing verified (status=${String(settled?.status ?? "unknown")})`,
        evidenceFiles: [callbackPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME77-REVIEW-001",
      area: "review_queue",
      requirement: "Review queue membership and timeline evidence remain consistent with candidate assist state transitions",
      severity: "Critical",
      serviceTargets: ["ingestion_llm_assist", "event_ledger", "operator_console"],
      evidenceFiles: [reviewPath],
      failureReasonCode: "assist_review_queue_state_mismatch",
      recommendedAction: "Stop operator ingestion triage and restore review-queue state projection + event timeline write paths."
    },
    async () => {
      if (!targetCandidateId || !targetClientId || !targetCampaignId || !executionId) {
        throw new Error("candidate/execution identifiers missing for review parity checks");
      }

      const candidate = unwrap(
        await req(`/ingestion-llm-assist/contact-candidates/${encodeURIComponent(targetCandidateId)}`, { token: operatorToken }),
        "get merged contact candidate view"
      );
      const reviewQueue = unwrap(
        await req(
          `/ingestion-llm-assist/contact-candidates/review-queue?clientId=${encodeURIComponent(targetClientId)}&campaignId=${encodeURIComponent(targetCampaignId)}&limit=300`,
          { token: operatorToken }
        ),
        "get review queue"
      );

      const inQueue = Array.isArray(reviewQueue) && reviewQueue.some((row) => row?.id === targetCandidateId);
      const llmAssistStatus = String(candidate?.llmAssistStatus ?? "");
      const shouldBeInQueue = llmAssistStatus === "REVIEW_REQUIRED";
      if (inQueue !== shouldBeInQueue) {
        throw new Error(`review queue parity mismatch (status=${llmAssistStatus}, inQueue=${inQueue})`);
      }

      const candidateTimeline = unwrap(
        await req(`/event-ledger/timeline?entityType=contact_candidate&entityId=${encodeURIComponent(targetCandidateId)}&limit=200`, {
          token: operatorToken
        }),
        "contact candidate timeline"
      );
      const executionTimeline = unwrap(
        await req(`/event-ledger/timeline?entityType=llm_assist_execution&entityId=${encodeURIComponent(executionId)}&limit=200`, {
          token: operatorToken
        }),
        "llm assist execution timeline"
      );

      const candidateEvents = Array.isArray(candidateTimeline) ? candidateTimeline.map((entry) => String(entry?.eventType ?? "")) : [];
      const executionEvents = Array.isArray(executionTimeline) ? executionTimeline.map((entry) => String(entry?.eventType ?? "")) : [];

      if (!candidateEvents.includes("ingestion_llm_assist.llm_assist_started")) {
        throw new Error("candidate timeline missing ingestion_llm_assist.llm_assist_started");
      }
      const candidateOutcome = candidateEvents.some((eventType) =>
        [
          "ingestion_llm_assist.llm_assist_completed",
          "ingestion_llm_assist.llm_assist_review_required",
          "ingestion_llm_assist.llm_assist_failed"
        ].includes(eventType)
      );
      if (!candidateOutcome) {
        throw new Error("candidate timeline missing llm assist terminal outcome event");
      }
      if (!executionEvents.includes("ingestion_llm_assist.execution_queued")) {
        throw new Error("execution timeline missing ingestion_llm_assist.execution_queued");
      }
      if (!executionEvents.includes("ingestion_llm_assist.execution_started")) {
        throw new Error("execution timeline missing ingestion_llm_assist.execution_started");
      }

      writeJson(reviewPath, {
        targetCandidateId,
        executionId,
        llmAssistStatus,
        supportStatus: candidate?.supportStatus?.status ?? null,
        shouldBeInQueue,
        inQueue,
        reviewQueueCount: Array.isArray(reviewQueue) ? reviewQueue.length : 0,
        candidateEventCount: candidateEvents.length,
        executionEventCount: executionEvents.length,
        candidateEvents,
        executionEvents
      });

      return {
        status: "passed",
        summary: `review queue parity + timeline evidence verified (status=${llmAssistStatus}, inQueue=${inQueue})`,
        evidenceFiles: [reviewPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME77-REVIEW-002",
      area: "review_override",
      requirement: "Review override actions are auditable and produce deterministic state transitions when candidate is review-required",
      severity: "Critical",
      serviceTargets: ["ingestion_llm_assist", "event_ledger", "operator_console"],
      evidenceFiles: [overridePath],
      failureReasonCode: "assist_review_override_audit_missing",
      recommendedAction: "Disable override actions and restore audited override transition handling before operator signoff."
    },
    async () => {
      if (!targetCandidateId || !executionId) {
        throw new Error("candidate/execution identifiers missing for override checks");
      }

      const candidate = unwrap(
        await req(`/ingestion-llm-assist/contact-candidates/${encodeURIComponent(targetCandidateId)}`, { token: operatorToken }),
        "read candidate before override"
      );

      if (String(candidate?.llmAssistStatus ?? "") !== "REVIEW_REQUIRED") {
        writeJson(overridePath, {
          targetCandidateId,
          skipped: true,
          reason: "candidate_not_review_required",
          llmAssistStatus: candidate?.llmAssistStatus ?? null
        });
        return {
          status: "passed",
          summary: "override path check skipped because candidate is not review-required",
          evidenceFiles: [overridePath]
        };
      }

      const overrideReason = `step77_override_${Date.now()}`;
      const override = unwrap(
        await req(`/ingestion-llm-assist/contact-candidates/${encodeURIComponent(targetCandidateId)}/override`, {
          method: "POST",
          token: operatorToken,
          body: {
            action: "reject",
            reason: overrideReason
          }
        }),
        "override review-required candidate"
      );

      const timeline = unwrap(
        await req(`/event-ledger/timeline?entityType=contact_candidate&entityId=${encodeURIComponent(targetCandidateId)}&limit=200`, {
          token: operatorToken
        }),
        "candidate timeline after override"
      );
      const events = Array.isArray(timeline) ? timeline.map((entry) => String(entry?.eventType ?? "")) : [];
      if (!events.includes("ingestion_llm_assist.llm_assist_override_rejected")) {
        throw new Error("candidate timeline missing ingestion_llm_assist.llm_assist_override_rejected");
      }

      writeJson(overridePath, {
        targetCandidateId,
        executionId,
        skipped: false,
        overrideAction: "reject",
        overrideReason,
        llmAssistStatusAfter: override?.llmAssistStatus ?? null,
        candidateStatusAfter: override?.status ?? null,
        reviewReasonAfter: override?.reviewReason ?? null,
        rejectionReasonAfter: override?.rejectionReason ?? null,
        timelineEvents: events
      });

      return {
        status: "passed",
        summary: "override transition audited via timeline evidence",
        evidenceFiles: [overridePath]
      };
    }
  );

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step77-llm-assist-review-runtime-smoke:failed", error);
  process.exitCode = 1;
});

