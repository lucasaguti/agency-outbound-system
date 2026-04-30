/* eslint-disable no-console */

const API_BASE = process.env.API_BASE ?? "http://localhost:4000/api";

const ADMIN_EMAIL = process.env.STEP35_ADMIN_EMAIL ?? "admin@agencyos.local";
const ADMIN_PASSWORD = process.env.STEP35_ADMIN_PASSWORD ?? "OperatorPass123!";
const OPERATOR_EMAIL = process.env.STEP35_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP35_OPERATOR_PASSWORD ?? "OperatorPass123!";
const CLIENT_EMAIL = process.env.STEP35_CLIENT_EMAIL ?? "manager@acme.test";
const CLIENT_PASSWORD = process.env.STEP35_CLIENT_PASSWORD ?? "Client123!";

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

  return { ok: response.ok, status: response.status, json };
}

function unwrap(res, label) {
  if (!res.ok) throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.json)}`);
  return res.json?.data;
}

async function login(principalType, email, password) {
  const response = await req("/auth/login", {
    method: "POST",
    body: { principalType, email, password }
  });
  const data = unwrap(response, `login ${principalType}:${email}`);
  assert(typeof data?.accessToken === "string", `missing access token for ${email}`);
  return data.accessToken;
}

async function main() {
  const [adminToken, operatorToken, clientToken] = await Promise.all([
    login("operator", ADMIN_EMAIL, ADMIN_PASSWORD),
    login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD),
    login("client", CLIENT_EMAIL, CLIENT_PASSWORD)
  ]);

  const adminControlPlaneRun = await req("/admin/llm-assist/run-preflight", { method: "POST", token: adminToken, body: {} });
  assert(adminControlPlaneRun.ok, "admin should be allowed to run control-plane preflight");

  const operatorControlPlaneRun = await req("/admin/llm-assist/run-preflight", {
    method: "POST",
    token: operatorToken,
    body: {}
  });
  assert(
    operatorControlPlaneRun.status === 403,
    `operator should be denied admin control-plane preflight, got ${operatorControlPlaneRun.status}`
  );

  const operatorFreshness = await req("/system/preflight/freshness", { token: operatorToken });
  assert(operatorFreshness.ok, "operator should be allowed to read preflight freshness");

  const clientFreshness = await req("/system/preflight/freshness", { token: clientToken });
  assert(clientFreshness.status === 403, `client should be denied preflight freshness, got ${clientFreshness.status}`);

  console.log("step35-system-ops-auth-regression:ok", {
    adminControlPlaneStatus: adminControlPlaneRun.status,
    operatorControlPlaneStatus: operatorControlPlaneRun.status,
    operatorFreshnessStatus: operatorFreshness.status,
    clientFreshnessStatus: clientFreshness.status
  });
}

main().catch((error) => {
  console.error("step35-system-ops-auth-regression:failed", error);
  process.exitCode = 1;
});

