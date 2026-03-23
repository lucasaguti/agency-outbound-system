/* eslint-disable no-console */

const API_BASE = process.env.API_BASE ?? "http://localhost:4000/api";
const OPERATOR_EMAIL = process.env.OPERATOR_EMAIL ?? "admin@agencyos.local";
const OPERATOR_PASSWORD = process.env.OPERATOR_PASSWORD ?? "OperatorPass123!";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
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

  return { ok: response.ok, status: response.status, json };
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
  return data.accessToken;
}

async function main() {
  const token = await loginOperator();

  const queue = unwrap(await req("/threads/queue", { token }), "threads queue");
  assert(Array.isArray(queue) && queue.length > 0, "Expected at least one queue item");

  const first = queue[0];
  assert(typeof first?.threadId === "string", "Queue item missing threadId");
  const threadId = first.threadId;

  const takeover = unwrap(await req(`/threads/${threadId}/takeover`, { method: "POST", token }), "thread takeover");
  assert(takeover?.threadId === threadId, "Takeover response thread mismatch");

  const manualSend = unwrap(
    await req("/messages/manual-send", {
      method: "POST",
      token,
      body: {
        threadId,
        subject: "Step20 manual reply smoke",
        body: "Manual operator response from step20 smoke script"
      }
    }),
    "manual send"
  );
  assert(typeof manualSend?.messageId === "string", "Manual send missing messageId");

  const createHandoff = unwrap(
    await req("/handoffs", {
      method: "POST",
      token,
      body: {
        threadId,
        handoffType: "CALL",
        qualificationStatus: "PENDING_REVIEW",
        notes: "Step20 smoke handoff"
      }
    }),
    "create handoff"
  );
  assert(typeof createHandoff?.id === "string", "Handoff create missing id");

  const updateHandoff = unwrap(
    await req(`/handoffs/${createHandoff.id}`, {
      method: "PATCH",
      token,
      body: {
        status: "SCHEDULED"
      }
    }),
    "update handoff"
  );
  assert(updateHandoff?.status === "SCHEDULED", "Handoff status did not update to SCHEDULED");

  const detail = unwrap(await req(`/threads/${threadId}`, { token }), "thread detail");
  assert(detail?.id === threadId, "Thread detail mismatch");

  const contactId = detail?.contact?.id;
  const campaignId = detail?.campaign?.id;
  const clientId = detail?.client?.id;
  assert(typeof contactId === "string", "Thread detail missing contactId");

  const suppression = unwrap(
    await req("/suppressions", {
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
    }),
    "create suppression"
  );
  assert(suppression?.activeFlag === true, "Suppression was not active");

  assert(typeof createHandoff.id === "string", "Missing handoff id evidence");
  assert(typeof suppression.id === "string", "Missing suppression id evidence");
  assert(typeof manualSend.messageId === "string", "Missing message id evidence");

  console.log("step20-operator-loop:ok", {
    threadId,
    messageId: manualSend.messageId,
    handoffId: createHandoff.id,
    suppressionId: suppression.id
  });
}

main()
  .catch((error) => {
    console.error("step20-operator-loop:failed", error);
    process.exitCode = 1;
  });

