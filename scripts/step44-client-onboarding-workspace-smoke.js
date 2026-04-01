/* eslint-disable no-console */

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:4000";
const OPERATOR_EMAIL = process.env.STEP44_OPERATOR_EMAIL ?? "operator@agency.test";
const OPERATOR_PASSWORD = process.env.STEP44_OPERATOR_PASSWORD ?? "Password123!";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function req(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "content-type": "application/json",
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {})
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
  return res.json?.data ?? res.json;
}

async function loginOperator() {
  const auth = unwrap(
    await req("/auth/login", {
      method: "POST",
      body: { principalType: "operator", email: OPERATOR_EMAIL, password: OPERATOR_PASSWORD }
    }),
    "operator login"
  );
  return auth?.accessToken ?? auth?.token;
}

function firstClientId(rows) {
  return Array.isArray(rows) && rows[0] && typeof rows[0].id === "string" ? rows[0].id : "";
}

async function main() {
  const token = await loginOperator();

  const clients = unwrap(await req("/clients", { token }), "list clients");
  let clientId = firstClientId(clients);

  if (!clientId) {
    const unique = Date.now().toString(36);
    const created = unwrap(
      await req("/clients", {
        method: "POST",
        token,
        body: {
          legalName: `Step44 Legal ${unique}`,
          displayName: `Step44 Display ${unique}`,
          primaryContactName: "Step44 Operator",
          primaryContactEmail: `step44-${unique}@agency.test`
        }
      }),
      "create client"
    );
    clientId = typeof created?.id === "string" ? created.id : "";
  }

  assert(Boolean(clientId), "client id missing");

  const onboarding = unwrap(
    await req(`/clients/${encodeURIComponent(clientId)}/onboarding`, { token }),
    "get onboarding"
  );

  const readiness = onboarding?.readiness;
  assert(readiness && typeof readiness === "object", "readiness payload missing");
  assert(Array.isArray(readiness.steps), "readiness steps missing");
  assert(readiness.steps.length >= 5, "readiness steps incomplete");
  assert(typeof readiness.overallStatus === "string", "overallStatus missing");

  const refreshed = unwrap(
    await req(`/clients/${encodeURIComponent(clientId)}/onboarding/refresh`, {
      method: "POST",
      token
    }),
    "refresh onboarding"
  );
  const refreshedReadiness = refreshed?.readiness;

  assert(refreshedReadiness && typeof refreshedReadiness === "object", "refreshed readiness missing");
  assert(Array.isArray(refreshedReadiness.steps), "refreshed steps missing");

  console.log("step44-client-onboarding-workspace-smoke:ok", {
    clientId,
    overallStatus: readiness.overallStatus,
    blockerCount: readiness.blockerCount,
    completedStepCount: readiness.completedStepCount,
    refreshedOverallStatus: refreshedReadiness.overallStatus,
    refreshedStepCount: Array.isArray(refreshedReadiness.steps) ? refreshedReadiness.steps.length : 0
  });
}

main().catch((error) => {
  console.error("step44-client-onboarding-workspace-smoke:fail", { message: error?.message ?? String(error) });
  process.exitCode = 1;
});

