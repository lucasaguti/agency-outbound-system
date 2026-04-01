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
  const runs = unwrap(await req("/ingestion/research/runs?limit=1", { token }), "list research runs");
  const firstRun = Array.isArray(runs) ? runs[0] : null;
  assert(firstRun?.id, "No research run found for step41 geography smoke");

  const runDetail = unwrap(await req(`/ingestion/research/runs/${encodeURIComponent(firstRun.id)}`, { token }), "get research run detail");
  const account = Array.isArray(runDetail?.accountHypotheses) ? runDetail.accountHypotheses[0] : null;
  const contact = Array.isArray(runDetail?.contactHypotheses) ? runDetail.contactHypotheses[0] : null;
  const candidateType = account?.id ? "ACCOUNT_HYPOTHESIS" : "CONTACT_HYPOTHESIS";
  const candidateId = account?.id ?? contact?.id;
  assert(candidateId, "No hypothesis candidate found");

  const before = unwrap(
    await req(`/ingestion/research/candidates/geography?candidateType=${candidateType}&candidateId=${encodeURIComponent(candidateId)}`, { token }),
    "candidate geography"
  );

  const rerun = unwrap(
    await req("/ingestion/research/candidates/geography/rerun", {
      method: "POST",
      token,
      body: { candidateType, candidateId, reason: "step41_smoke", forceLlm: false }
    }),
    "rerun candidate geography"
  );

  console.log("step41-geography-verification-smoke:ok", {
    runId: firstRun.id,
    candidateType,
    candidateId,
    beforeCount: Array.isArray(before) ? before.length : 0,
    afterCount: Array.isArray(rerun) ? rerun.length : 0
  });
}

main().catch((error) => {
  console.error("step41-geography-verification-smoke:fail", { message: error?.message ?? String(error) });
  process.exitCode = 1;
});

