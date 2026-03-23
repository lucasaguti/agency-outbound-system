/* eslint-disable no-console */

const API_BASE = process.env.API_BASE ?? "http://localhost:4000/api";
const OPERATOR_EMAIL = process.env.OPERATOR_EMAIL ?? "admin@agencyos.local";
const OPERATOR_PASSWORD = process.env.OPERATOR_PASSWORD ?? "OperatorPass123!";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function req(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  let json = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }

  return {
    ok: response.ok,
    status: response.status,
    json,
    requestId: response.headers.get("x-request-id") ?? null
  };
}

function unwrap(res, label) {
  if (!res.ok) {
    throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.json)}`);
  }
  return res.json?.data;
}

async function loginOperator() {
  const response = await req("/auth/login", {
    method: "POST",
    body: {
      email: OPERATOR_EMAIL,
      password: OPERATOR_PASSWORD,
      principalType: "operator"
    }
  });
  const data = unwrap(response, "operator login");
  assert(typeof data?.accessToken === "string", "Missing operator accessToken");
  return { token: data.accessToken, requestId: response.requestId };
}

async function loadTimeline(token, entityType, entityId) {
  const response = await req(
    `/event-ledger/timeline?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}&limit=50`,
    { token }
  );
  const rows = unwrap(response, `timeline ${entityType}:${entityId}`);
  assert(Array.isArray(rows), "Timeline rows must be array");
  return { rows, requestId: response.requestId };
}

async function main() {
  const auth = await loginOperator();
  const token = auth.token;

  const queueRes = await req("/threads/queue", { token });
  const queue = unwrap(queueRes, "threads queue");
  assert(Array.isArray(queue) && queue.length > 0, "Expected at least one queue item");

  const first = queue[0];
  assert(typeof first?.threadId === "string", "Queue item missing threadId");
  const threadId = first.threadId;

  const takeoverRes = await req(`/threads/${threadId}/takeover`, { method: "POST", token });
  const takeover = unwrap(takeoverRes, "thread takeover");
  assert(takeover?.threadId === threadId, "Takeover response thread mismatch");
  assert(typeof takeoverRes.requestId === "string", "Missing requestId for takeover");

  const manualSendRes = await req("/messages/manual-send", {
    method: "POST",
    token,
    body: {
      threadId,
      subject: "Step24 manual reply regression",
      body: "Manual operator response from step24 regression"
    }
  });
  const manualSend = unwrap(manualSendRes, "manual send");
  assert(typeof manualSend?.messageId === "string", "Manual send missing messageId");
  assert(typeof manualSendRes.requestId === "string", "Missing requestId for manual send");

  const createHandoffRes = await req("/handoffs", {
    method: "POST",
    token,
    body: {
      threadId,
      handoffType: "CALL",
      qualificationStatus: "PENDING_REVIEW",
      notes: "Step24 operator loop handoff"
    }
  });
  const createHandoff = unwrap(createHandoffRes, "create handoff");
  assert(typeof createHandoff?.id === "string", "Handoff create missing id");

  const updateHandoffRes = await req(`/handoffs/${createHandoff.id}`, {
    method: "PATCH",
    token,
    body: { status: "SCHEDULED" }
  });
  const updateHandoff = unwrap(updateHandoffRes, "update handoff");
  assert(updateHandoff?.status === "SCHEDULED", "Handoff status did not update to SCHEDULED");

  const detailRes = await req(`/threads/${threadId}`, { token });
  const detail = unwrap(detailRes, "thread detail");
  assert(detail?.id === threadId, "Thread detail mismatch");

  const contactId = detail?.contact?.id;
  const campaignId = detail?.campaign?.id;
  const clientId = detail?.client?.id;
  assert(typeof contactId === "string", "Thread detail missing contactId");

  const suppressionRes = await req("/suppressions", {
    method: "POST",
    token,
    body: {
      scope: "CAMPAIGN",
      reason: "COOLDOWN",
      campaignId,
      clientId,
      contactId,
      sourceThreadId: threadId
    }
  });
  const suppression = unwrap(suppressionRes, "create suppression");
  assert(suppression?.activeFlag === true, "Suppression was not active");

  const threadTimeline = await loadTimeline(token, "thread", threadId);
  const handoffTimeline = await loadTimeline(token, "handoff", createHandoff.id);
  const messageTimeline = await loadTimeline(token, "message", manualSend.messageId);

  assert(
    threadTimeline.rows.some((row) => typeof row.eventType === "string" && row.eventType.includes("thread_takeover")),
    "Thread timeline missing takeover event evidence"
  );

  assert(
    handoffTimeline.rows.some((row) => typeof row.eventType === "string" && row.eventType.includes("handoff_scheduled")),
    "Handoff timeline missing scheduled evidence"
  );

  assert(
    messageTimeline.rows.some((row) => typeof row.eventType === "string" && row.eventType.includes("manual_reply_sent")),
    "Message timeline missing manual reply evidence"
  );

  console.log("step24-operator-loop-regression:ok", {
    loginRequestId: auth.requestId,
    requestIds: {
      queue: queueRes.requestId,
      takeover: takeoverRes.requestId,
      manualSend: manualSendRes.requestId,
      createHandoff: createHandoffRes.requestId,
      updateHandoff: updateHandoffRes.requestId,
      threadDetail: detailRes.requestId,
      suppression: suppressionRes.requestId,
      threadTimeline: threadTimeline.requestId,
      handoffTimeline: handoffTimeline.requestId,
      messageTimeline: messageTimeline.requestId
    },
    evidence: {
      threadId,
      messageId: manualSend.messageId,
      handoffId: createHandoff.id,
      suppressionId: suppression.id
    }
  });
}

main().catch((error) => {
  console.error("step24-operator-loop-regression:failed", error);
  process.exitCode = 1;
});

