/* eslint-disable no-console */
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const {
  API_BASE,
  createContext,
  req,
  unwrap,
  login,
  runCheck,
  writeJson,
  finalize
} = require("./step37-runtime-utils");

const OPERATOR_EMAIL = process.env.STEP76_OPERATOR_EMAIL ?? process.env.STEP73_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP76_OPERATOR_PASSWORD ?? process.env.STEP73_OPERATOR_PASSWORD ?? "OperatorPass123!";
const ADMIN_EMAIL = process.env.STEP76_ADMIN_EMAIL ?? process.env.STEP73_ADMIN_EMAIL ?? "admin@agencyos.local";
const ADMIN_PASSWORD = process.env.STEP76_ADMIN_PASSWORD ?? process.env.STEP73_ADMIN_PASSWORD ?? "OperatorPass123!";
const COMPOSITION_TOKEN = String(process.env.OUTBOUND_COMPOSITION_INTERNAL_TOKEN ?? "").trim();

const WEBHOOK_PRIVATE_KEY =
  process.env.SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY ??
  (process.env.SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY_FILE
    ? fs.readFileSync(process.env.SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY_FILE, "utf8")
    : undefined);

const ctx = createContext("step76-sendgrid-webhook-feedback-smoke");

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(check, label, timeoutMs = 60000, intervalMs = 1250) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const result = await check();
    if (result) {
      return result;
    }
    await sleep(intervalMs);
  }
  throw new Error(`timed out waiting for ${label}`);
}

function signWebhookBody(rawBody) {
  if (!WEBHOOK_PRIVATE_KEY) {
    throw new Error("SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY or *_FILE is required for signed webhook checks");
  }
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const payload = Buffer.concat([Buffer.from(timestamp, "utf8"), Buffer.from(rawBody, "utf8")]);
  const signature = crypto.sign(null, payload, WEBHOOK_PRIVATE_KEY).toString("base64");
  return { timestamp, signature };
}

async function postSignedWebhook(events) {
  const rawBody = JSON.stringify(events);
  const { timestamp, signature } = signWebhookBody(rawBody);
  const response = await fetch(`${API_BASE}/integrations/sendgrid/event-webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-twilio-email-event-webhook-timestamp": timestamp,
      "x-twilio-email-event-webhook-signature": signature
    },
    body: rawBody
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

function pickMessage(threadDetail, messageId) {
  const rows = Array.isArray(threadDetail?.messages) ? threadDetail.messages : [];
  return rows.find((row) => row?.id === messageId) ?? null;
}

async function main() {
  const authPath = path.join(ctx.artifactDir, "auth-and-prereqs.json");
  const compositionPath = path.join(ctx.artifactDir, "composition-proof.json");
  const sendPath = path.join(ctx.artifactDir, "send-execution.json");
  const webhookPath = path.join(ctx.artifactDir, "webhook-feedback.json");
  const ledgerPath = path.join(ctx.artifactDir, "ledger-and-safety.json");

  let operatorToken = null;
  let adminToken = null;
  let targetEnrollmentId = null;
  let targetStepNumber = 1;

  let targetThreadId = null;
  let targetCampaignId = null;
  let targetContactId = null;

  let sentMessageId = null;
  let sentProviderMessageId = null;

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME76-AUTH-001",
      area: "auth_and_prereqs",
      requirement: "Operator/admin auth and internal/provider webhook prerequisites are available for outbound live checks",
      severity: "Critical",
      serviceTargets: ["auth", "outbound_composition", "sendgrid"],
      evidenceFiles: [authPath],
      failureReasonCode: "outbound_step76_auth_or_prereq_missing",
      recommendedAction: "Restore operator/admin credentials and internal/provider webhook signing prerequisites before running outbound live checks."
    },
    async () => {
      [operatorToken, adminToken] = await Promise.all([
        login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD),
        login("operator", ADMIN_EMAIL, ADMIN_PASSWORD)
      ]);

      if (!COMPOSITION_TOKEN) {
        throw new Error("OUTBOUND_COMPOSITION_INTERNAL_TOKEN is required");
      }
      if (!WEBHOOK_PRIVATE_KEY) {
        throw new Error("SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY or SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY_FILE is required");
      }

      const enrollmentsRes = await req("/sequence-enrollments?status=ACTIVE&limit=50", { token: operatorToken });
      const enrollments = unwrap(enrollmentsRes, "active enrollment list");
      const active = Array.isArray(enrollments) ? enrollments.find((row) => row?.campaign?.status === "ACTIVE") ?? enrollments[0] : null;
      if (!active?.id) {
        throw new Error("no active enrollment available for composition proof");
      }
      targetEnrollmentId = active.id;
      targetStepNumber = Math.max(1, Number(active.currentStepNumber ?? 0) + 1);

      const queueRes = await req("/threads/queue", { token: operatorToken });
      const queue = unwrap(queueRes, "threads queue list");
      const queueRows = Array.isArray(queue) ? queue : [];

      let selected = null;
      for (const row of queueRows.slice(0, 20)) {
        const threadId = row?.thread?.id;
        if (typeof threadId !== "string" || threadId.length === 0) {
          continue;
        }
        const detailRes = await req(`/threads/${encodeURIComponent(threadId)}`, { token: operatorToken });
        const detail = unwrap(detailRes, `thread detail ${threadId}`);
        if (detail?.campaign?.status === "ACTIVE" && typeof detail?.campaign?.id === "string" && typeof detail?.contact?.id === "string") {
          selected = detail;
          break;
        }
      }

      if (!selected?.id) {
        throw new Error("no ACTIVE thread found in queue for send/webhook safety checks");
      }

      targetThreadId = selected.id;
      targetCampaignId = selected.campaign.id;
      targetContactId = selected.contact.id;

      writeJson(authPath, {
        operatorEmail: OPERATOR_EMAIL,
        adminEmail: ADMIN_EMAIL,
        operatorTokenReceived: Boolean(operatorToken),
        adminTokenReceived: Boolean(adminToken),
        compositionTokenPresent: Boolean(COMPOSITION_TOKEN),
        webhookPrivateKeyPresent: Boolean(WEBHOOK_PRIVATE_KEY),
        targetEnrollmentId,
        targetStepNumber,
        targetThreadId,
        targetCampaignId,
        targetContactId
      });

      return {
        status: "passed",
        summary: `auth+prereqs ready (enrollment=${targetEnrollmentId}, thread=${targetThreadId})`,
        evidenceFiles: [authPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME76-COMPOSE-001",
      area: "composition",
      requirement: "Outbound composition persists run/artifact evidence with provider-first default and explicit fallback semantics",
      severity: "Critical",
      serviceTargets: ["outbound_composition", "worker", "event_ledger"],
      evidenceFiles: [compositionPath],
      failureReasonCode: "outbound_composition_live_proof_missing",
      recommendedAction: "Disable outbound launch and restore provider-backed composition or explicit deterministic fallback reason handling."
    },
    async () => {
      const previewRes = await req("/outbound-composition/preview", {
        method: "POST",
        headers: { "x-outbound-composition-token": COMPOSITION_TOKEN },
        body: {
          sequenceEnrollmentId: targetEnrollmentId,
          stepNumber: targetStepNumber,
          forceRerun: true
        }
      });
      const preview = unwrap(previewRes, "outbound composition preview for step76");

      if (typeof preview?.runId !== "string" || preview.runId.length === 0) {
        throw new Error("composition preview missing runId");
      }
      if (typeof preview?.artifactId !== "string" || preview.artifactId.length === 0) {
        throw new Error("composition preview missing artifactId");
      }

      const providerName = String(preview?.providerName ?? "").trim().toLowerCase();
      const fallbackReason = typeof preview?.fallbackReason === "string" ? preview.fallbackReason : null;
      if (providerName !== "openai" && !fallbackReason) {
        throw new Error("composition was not provider-backed and fallback reason was not explicit");
      }

      const runTimelineRes = await req(
        `/event-ledger/timeline?entityType=outbound_composition&entityId=${encodeURIComponent(targetEnrollmentId)}&limit=100`,
        { token: operatorToken }
      );
      const runTimeline = unwrap(runTimelineRes, "outbound_composition timeline");
      const hasRunSaved = Array.isArray(runTimeline)
        ? runTimeline.some((entry) => {
            const eventType = String(entry?.eventType ?? "");
            return eventType.includes("run_saved") || eventType.includes("fallback_saved") || eventType.includes("review_saved");
          })
        : false;
      if (!hasRunSaved) {
        throw new Error("outbound composition timeline missing saved/fallback/review evidence event");
      }

      writeJson(compositionPath, {
        requestId: previewRes.requestId,
        runId: preview.runId,
        artifactId: preview.artifactId,
        providerName: preview.providerName,
        providerModel: preview.providerModel,
        promptVersion: preview.promptVersion,
        fallbackReason: preview.fallbackReason,
        reviewReason: preview.reviewReason,
        mode: preview.mode,
        reused: preview.reused,
        timelineRequestId: runTimelineRes.requestId,
        timelineEventCount: Array.isArray(runTimeline) ? runTimeline.length : 0,
        timelineHasSavedSignal: hasRunSaved
      });

      return {
        status: "passed",
        summary: `composition proven (runId=${preview.runId}, provider=${preview.providerName ?? "unknown"})`,
        evidenceFiles: [compositionPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME76-SEND-001",
      area: "send_execution",
      requirement: "Manual send execution path reaches provider acceptance and persists provider response evidence",
      severity: "Critical",
      serviceTargets: ["messages", "sendgrid"],
      evidenceFiles: [sendPath],
      failureReasonCode: "send_provider_acceptance_failed",
      recommendedAction: "Disable outbound sends and restore provider key/configuration and message send execution path."
    },
    async () => {
      const subject = `Step76 send execution proof ${new Date().toISOString()}`;
      const body = "Step 76 runtime smoke: provider acceptance and webhook safety assertions.";

      const sendRes = await req("/messages/manual-send", {
        method: "POST",
        token: operatorToken,
        body: {
          threadId: targetThreadId,
          subject,
          body
        }
      });
      const sent = unwrap(sendRes, "manual send execution");

      if (sent?.accepted !== true) {
        throw new Error(`provider did not accept send request (accepted=${String(sent?.accepted)})`);
      }
      if (typeof sent?.messageId !== "string" || sent.messageId.length === 0) {
        throw new Error("manual send response missing messageId");
      }

      sentMessageId = sent.messageId;
      sentProviderMessageId = typeof sent?.providerMessageId === "string" ? sent.providerMessageId : null;

      const identityId = String(sent?.sendingIdentityId ?? "");
      if (!identityId) {
        throw new Error("manual send response missing sendingIdentityId");
      }

      await req(`/sending-identities/${encodeURIComponent(identityId)}`, {
        method: "PATCH",
        token: adminToken,
        body: { complaintThreshold: 0 }
      });

      writeJson(sendPath, {
        requestId: sendRes.requestId,
        threadId: targetThreadId,
        campaignId: targetCampaignId,
        contactId: targetContactId,
        messageId: sentMessageId,
        providerMessageId: sentProviderMessageId,
        accepted: sent.accepted,
        sendingIdentityId: identityId,
        sendingIdentitySource: sent.sendingIdentitySource ?? null
      });

      return {
        status: "passed",
        summary: `send accepted (messageId=${sentMessageId}, providerMessageId=${sentProviderMessageId ?? "n/a"})`,
        evidenceFiles: [sendPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME76-WEBHOOK-001",
      area: "webhook_and_safety",
      requirement: "Signed webhook feedback mutates message state, writes ledger truth, and triggers campaign safety auto-pause on complaint threshold",
      severity: "Critical",
      serviceTargets: ["sendgrid", "messages", "event_ledger", "campaigns"],
      evidenceFiles: [webhookPath, ledgerPath],
      failureReasonCode: "webhook_feedback_or_campaign_safety_broken",
      recommendedAction: "Disable live outbound and restore webhook signature verification, message status mutation, and campaign safety automation parity."
    },
    async () => {
      if (!sentMessageId) {
        throw new Error("sent message id unavailable for webhook assertions");
      }

      const baseArgs = {
        messageId: sentMessageId,
        campaignId: targetCampaignId,
        threadId: targetThreadId,
        contactId: targetContactId
      };

      const deliveredEvent = {
        event: "delivered",
        email: `${targetContactId}@step76.local`,
        timestamp: Math.floor(Date.now() / 1000),
        sg_message_id: sentProviderMessageId ?? undefined,
        custom_args: baseArgs
      };
      const deliveredRes = await postSignedWebhook([deliveredEvent]);
      if (!deliveredRes.ok) {
        throw new Error(`delivered webhook failed (${deliveredRes.status}): ${deliveredRes.text}`);
      }

      await waitFor(async () => {
        const threadRes = await req(`/threads/${encodeURIComponent(targetThreadId)}`, { token: operatorToken });
        const detail = unwrap(threadRes, "thread detail after delivered webhook");
        const row = pickMessage(detail, sentMessageId);
        return row?.status === "DELIVERED" ? row : null;
      }, "message DELIVERED state");

      const complaintEvent = {
        event: "spamreport",
        reason: "step76-runtime-complaint",
        email: `${targetContactId}@step76.local`,
        timestamp: Math.floor(Date.now() / 1000),
        sg_message_id: sentProviderMessageId ?? undefined,
        custom_args: baseArgs
      };
      const complaintRes = await postSignedWebhook([complaintEvent]);
      if (!complaintRes.ok) {
        throw new Error(`complaint webhook failed (${complaintRes.status}): ${complaintRes.text}`);
      }

      const failedMessage = await waitFor(async () => {
        const threadRes = await req(`/threads/${encodeURIComponent(targetThreadId)}`, { token: operatorToken });
        const detail = unwrap(threadRes, "thread detail after complaint webhook");
        const row = pickMessage(detail, sentMessageId);
        return row?.status === "FAILED" ? row : null;
      }, "message FAILED state after complaint");

      const pausedCampaign = await waitFor(async () => {
        const campaignRes = await req(`/campaigns/${encodeURIComponent(targetCampaignId)}`, { token: operatorToken });
        const campaign = unwrap(campaignRes, "campaign detail after complaint");
        return campaign?.status === "PAUSED" ? campaign : null;
      }, "campaign auto-paused after complaint");

      const messageTimelineRes = await req(
        `/event-ledger/timeline?entityType=message&entityId=${encodeURIComponent(sentMessageId)}&limit=50`,
        { token: operatorToken }
      );
      const messageTimeline = unwrap(messageTimelineRes, "message timeline for webhook truth");
      const campaignTimelineRes = await req(
        `/event-ledger/timeline?entityType=campaign&entityId=${encodeURIComponent(targetCampaignId)}&limit=50`,
        { token: operatorToken }
      );
      const campaignTimeline = unwrap(campaignTimelineRes, "campaign timeline for safety truth");

      const hasDelivered = Array.isArray(messageTimeline)
        ? messageTimeline.some((entry) => String(entry?.eventType ?? "") === "messages.email_delivered")
        : false;
      const hasComplaint = Array.isArray(messageTimeline)
        ? messageTimeline.some((entry) => String(entry?.eventType ?? "") === "messages.email_complaint_received")
        : false;
      const hasAutoPaused = Array.isArray(campaignTimeline)
        ? campaignTimeline.some((entry) => String(entry?.eventType ?? "") === "campaigns.campaign_auto_paused")
        : false;

      if (!hasDelivered || !hasComplaint || !hasAutoPaused) {
        throw new Error(
          `ledger truth missing expected events delivered=${hasDelivered} complaint=${hasComplaint} autoPaused=${hasAutoPaused}`
        );
      }

      writeJson(webhookPath, {
        messageId: sentMessageId,
        providerMessageId: sentProviderMessageId,
        deliveredWebhook: {
          requestId: deliveredRes.requestId,
          status: deliveredRes.status,
          body: deliveredRes.json ?? deliveredRes.text
        },
        complaintWebhook: {
          requestId: complaintRes.requestId,
          status: complaintRes.status,
          body: complaintRes.json ?? complaintRes.text
        },
        messageStatusAfterComplaint: failedMessage?.status ?? null,
        campaignStatusAfterComplaint: pausedCampaign?.status ?? null
      });

      writeJson(ledgerPath, {
        messageTimelineRequestId: messageTimelineRes.requestId,
        campaignTimelineRequestId: campaignTimelineRes.requestId,
        hasDelivered,
        hasComplaint,
        hasAutoPaused,
        messageTimeline,
        campaignTimeline
      });

      return {
        status: "passed",
        summary: `webhook feedback + campaign safety verified (message=${sentMessageId}, campaign=${targetCampaignId})`,
        evidenceFiles: [webhookPath, ledgerPath]
      };
    }
  );

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step76-sendgrid-webhook-feedback-smoke:failed", error);
  process.exitCode = 1;
});

