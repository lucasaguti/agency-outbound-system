/* eslint-disable no-console */

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:4000";
const OPERATOR_EMAIL = process.env.STEP43_OPERATOR_EMAIL ?? "operator@agency.test";
const OPERATOR_PASSWORD = process.env.STEP43_OPERATOR_PASSWORD ?? "Password123!";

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

function firstId(rows) {
  return Array.isArray(rows) && rows[0] && typeof rows[0].id === "string" ? rows[0].id : "";
}

async function main() {
  const token = await loginOperator();

  const clients = unwrap(await req("/clients", { token }), "list clients");
  assert(Array.isArray(clients), "clients response is not an array");

  let clientId = firstId(clients);

  if (!clientId) {
    const unique = Date.now().toString(36);
    const created = unwrap(
      await req("/clients", {
        method: "POST",
        token,
        body: {
          legalName: `Step43 Legal ${unique}`,
          displayName: `Step43 Display ${unique}`,
          primaryContactName: "Step43 Operator",
          primaryContactEmail: `step43-${unique}@agency.test`
        }
      }),
      "create fallback client"
    );
    clientId = typeof created?.id === "string" ? created.id : "";
  }

  assert(Boolean(clientId), "client id unavailable after list/create");

  const detail = unwrap(await req(`/clients/${encodeURIComponent(clientId)}`, { token }), "get client");
  assert(typeof detail?.id === "string", "client detail missing id");

  const updated = unwrap(
    await req(`/clients/${encodeURIComponent(clientId)}`, {
      method: "PATCH",
      token,
      body: { displayName: `${detail?.displayName ?? "Client"} (step43)` }
    }),
    "update client"
  );
  assert(typeof updated?.id === "string", "updated client missing id");

  const onboarding = unwrap(
    await req(`/clients/${encodeURIComponent(clientId)}/onboarding`, { token }),
    "get client onboarding"
  );
  assert(onboarding && typeof onboarding === "object", "onboarding snapshot missing");

  console.log("step43-client-management-surface-smoke:ok", {
    clientId,
    hasOnboardingClient: Boolean(onboarding?.client?.id),
    hasProfileSummary: onboarding?.activeProfile ? true : false,
    offersCount: Array.isArray(onboarding?.currentOffers) ? onboarding.currentOffers.length : 0,
    identitiesCount: Array.isArray(onboarding?.sendingIdentities) ? onboarding.sendingIdentities.length : 0
  });
}

main().catch((error) => {
  console.error("step43-client-management-surface-smoke:fail", { message: error?.message ?? String(error) });
  process.exitCode = 1;
});

