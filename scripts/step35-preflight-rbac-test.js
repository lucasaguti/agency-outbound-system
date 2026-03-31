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

  const adminRun = await req("/system/preflight/run", { method: "POST", token: adminToken, body: {} });
  assert(adminRun.ok, "admin should be allowed to run preflight");

  const operatorRun = await req("/system/preflight/run", { method: "POST", token: operatorToken, body: {} });
  assert(operatorRun.ok, "operator should be allowed to run preflight");

  const clientRun = await req("/system/preflight/run", { method: "POST", token: clientToken, body: {} });
  assert(clientRun.status === 403, `client should be forbidden from preflight, got ${clientRun.status}`);

  const unauthRun = await req("/system/preflight/run", { method: "POST", body: {} });
  assert(unauthRun.status === 401, `unauthenticated preflight should be denied, got ${unauthRun.status}`);

  const operatorHealth = await req("/system/health", { token: operatorToken });
  assert(operatorHealth.ok, "operator should be allowed to read health snapshot");

  console.log("step35-preflight-rbac-test:ok", {
    adminStatus: adminRun.status,
    operatorStatus: operatorRun.status,
    clientStatus: clientRun.status,
    unauthStatus: unauthRun.status,
    operatorHealthStatus: operatorHealth.status
  });
}

main().catch((error) => {
  console.error("step35-preflight-rbac-test:failed", error);
  process.exitCode = 1;
});

