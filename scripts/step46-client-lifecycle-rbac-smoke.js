/* eslint-disable no-console */

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:4000";
const ADMIN_EMAIL = process.env.STEP46_ADMIN_EMAIL ?? "admin@agency.test";
const ADMIN_PASSWORD = process.env.STEP46_ADMIN_PASSWORD ?? "Password123!";
const OPERATOR_EMAIL = process.env.STEP46_OPERATOR_EMAIL ?? "operator@agency.test";
const OPERATOR_PASSWORD = process.env.STEP46_OPERATOR_PASSWORD ?? "Password123!";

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
  if (!res.ok) {
    throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.json)}`);
  }
  return res.json?.data ?? res.json;
}

async function loginOperator(email, password) {
  const auth = unwrap(
    await req("/auth/login", {
      method: "POST",
      body: { principalType: "operator", email, password }
    }),
    `login ${email}`
  );

  return auth?.accessToken ?? auth?.token;
}

function hasForbiddenStatus(res) {
  return res.status === 403 || res.status === 401;
}

async function main() {
  const [adminToken, operatorToken] = await Promise.all([
    loginOperator(ADMIN_EMAIL, ADMIN_PASSWORD),
    loginOperator(OPERATOR_EMAIL, OPERATOR_PASSWORD)
  ]);

  const unique = Date.now().toString(36);
  const created = unwrap(
    await req("/clients", {
      method: "POST",
      token: adminToken,
      body: {
        legalName: `Step46 Legal ${unique}`,
        displayName: `Step46 Display ${unique}`,
        primaryContactName: "Step46 Admin",
        primaryContactEmail: `step46-${unique}@agency.test`
      }
    }),
    "admin create client"
  );
  const clientId = String(created?.id ?? "");
  assert(Boolean(clientId), "client id missing after create");

  const operatorRead = await req(`/clients/${encodeURIComponent(clientId)}`, { token: operatorToken });
  assert(operatorRead.ok, "operator should be able to read client detail");

  const operatorRefresh = await req(`/clients/${encodeURIComponent(clientId)}/onboarding/refresh`, {
    method: "POST",
    token: operatorToken
  });
  assert(operatorRefresh.ok, "operator should be able to refresh onboarding");

  const operatorCreate = await req("/clients", {
    method: "POST",
    token: operatorToken,
    body: {
      legalName: `Step46 Operator Legal ${unique}`,
      displayName: `Step46 Operator Display ${unique}`,
      primaryContactName: "Step46 Operator",
      primaryContactEmail: `step46-op-${unique}@agency.test`
    }
  });
  assert(hasForbiddenStatus(operatorCreate), "operator create client should be forbidden");

  const operatorUpdate = await req(`/clients/${encodeURIComponent(clientId)}`, {
    method: "PATCH",
    token: operatorToken,
    body: { displayName: `Step46 operator blocked ${unique}` }
  });
  assert(hasForbiddenStatus(operatorUpdate), "operator update client should be forbidden");

  const operatorArchive = await req(`/clients/${encodeURIComponent(clientId)}/archive`, {
    method: "POST",
    token: operatorToken
  });
  assert(hasForbiddenStatus(operatorArchive), "operator archive should be forbidden");

  const operatorImpact = await req(`/clients/${encodeURIComponent(clientId)}/dependency-impact`, {
    token: operatorToken
  });
  assert(hasForbiddenStatus(operatorImpact), "operator dependency-impact should be forbidden");

  const archived = unwrap(
    await req(`/clients/${encodeURIComponent(clientId)}/archive`, {
      method: "POST",
      token: adminToken
    }),
    "admin archive client"
  );
  assert(archived?.status === "INACTIVE", "archived client should be INACTIVE");

  const defaultList = unwrap(await req("/clients", { token: adminToken }), "admin list default");
  const includesArchivedByDefault = Array.isArray(defaultList) && defaultList.some((item) => item?.id === clientId);
  assert(!includesArchivedByDefault, "archived client should be hidden from default list");

  const includeInactiveList = unwrap(
    await req("/clients?includeInactive=true", { token: adminToken }),
    "admin list includeInactive"
  );
  const includesArchivedExplicit =
    Array.isArray(includeInactiveList) && includeInactiveList.some((item) => item?.id === clientId);
  assert(includesArchivedExplicit, "archived client should be visible when includeInactive=true");

  const impact = unwrap(
    await req(`/clients/${encodeURIComponent(clientId)}/dependency-impact`, { token: adminToken }),
    "admin dependency-impact"
  );
  assert(impact?.guardedDelete?.enabled === false, "guarded delete should be disabled");
  assert(impact?.guardedDelete?.blocked === true, "guarded delete should be blocked");

  const deleteAttempt = await req(`/clients/${encodeURIComponent(clientId)}`, {
    method: "DELETE",
    token: adminToken
  });
  assert(deleteAttempt.status === 400, "delete endpoint should return policy block");

  const campaignAttempt = await req("/campaigns", {
    method: "POST",
    token: adminToken,
    body: {
      clientId,
      clientProfileId: "fake-client-profile",
      playbookVersionId: "fake-playbook-version",
      offerProfileId: "fake-offer-profile",
      sequencePresetId: "fake-sequence-preset",
      campaignName: `Step46 Campaign ${unique}`,
      icpSummary: "step46 archived client guard",
      handoffType: "CALL",
      personalizationMode: "MINIMAL"
    }
  });
  assert(campaignAttempt.status === 400, "campaign create for archived client should be blocked");

  console.log("step46-client-lifecycle-rbac-smoke:ok", {
    clientId,
    archivedStatus: archived?.status,
    operatorCreateStatus: operatorCreate.status,
    operatorUpdateStatus: operatorUpdate.status,
    operatorArchiveStatus: operatorArchive.status,
    operatorImpactStatus: operatorImpact.status,
    deleteStatus: deleteAttempt.status,
    campaignAttemptStatus: campaignAttempt.status,
    guardedDelete: impact?.guardedDelete
  });
}

main().catch((error) => {
  console.error("step46-client-lifecycle-rbac-smoke:fail", {
    message: error?.message ?? String(error)
  });
  process.exitCode = 1;
});

