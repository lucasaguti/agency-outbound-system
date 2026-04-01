/* eslint-disable no-console */

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:4000";
const OPERATOR_EMAIL = process.env.STEP41_OPERATOR_EMAIL ?? "operator@agency.test";
const OPERATOR_PASSWORD = process.env.STEP41_OPERATOR_PASSWORD ?? "Password123!";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function req(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "content-type": "application/json",
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers ?? {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const text = await response.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
  }
  return { ok: response.ok, status: response.status, json };
}

function unwrap(res, label) {
  if (!res.ok) throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.json)}`);
  if (res.json && typeof res.json === "object" && "data" in res.json) return res.json.data;
  return res.json;
}

async function loginOperator() {
  const response = await req("/auth/login", {
    method: "POST",
    body: { principalType: "operator", email: OPERATOR_EMAIL, password: OPERATOR_PASSWORD }
  });
  const data = unwrap(response, "operator login");
  const token = data?.accessToken ?? data?.token;
  assert(typeof token === "string" && token.length > 10, "Missing operator token");
  return token;
}

async function main() {
  const token = await loginOperator();

  const queue = unwrap(await req("/ingestion/research/sendable-queue?limit=1", { token }), "sendable queue");
  const first = Array.isArray(queue) ? queue[0] : null;
  assert(first?.id, "No sendable contact hypothesis found for handoff smoke");

  const sendability = unwrap(
    await req(`/ingestion/research/candidates/sendability?candidateType=CONTACT_HYPOTHESIS&candidateId=${encodeURIComponent(first.id)}`, { token }),
    "candidate sendability"
  );

  let handoffStatus = "not_attempted";
  const handoffRes = await req("/ingestion/research/candidates/handoff", {
    method: "POST",
    token,
    body: { candidateType: "CONTACT_HYPOTHESIS", candidateId: first.id, reason: "step41_smoke" }
  });

  if (handoffRes.ok) {
    const handoff = unwrap(handoffRes, "candidate handoff");
    handoffStatus = `created:${handoff?.handoffId ?? "unknown"}`;
  } else {
    handoffStatus = `blocked:${handoffRes.status}`;
  }

  console.log("step41-sendability-handoff-smoke:ok", {
    candidateId: first.id,
    sendabilityApproved: Boolean(sendability?.approved),
    blockers: Array.isArray(sendability?.blockers) ? sendability.blockers : [],
    handoffStatus
  });
}

main().catch((error) => {
  console.error("step41-sendability-handoff-smoke:fail", { message: error?.message ?? String(error) });
  process.exitCode = 1;
});

