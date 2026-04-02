/* eslint-disable no-console */

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:4000";
const OPERATOR_EMAIL = process.env.STEP49_OPERATOR_EMAIL ?? "operator@agency.test";
const OPERATOR_PASSWORD = process.env.STEP49_OPERATOR_PASSWORD ?? "Password123!";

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

async function ensureClient(token) {
  const clients = unwrap(await req("/clients?includeInactive=true", { token }), "list clients");
  const first = Array.isArray(clients) ? clients.find((row) => typeof row?.id === "string") : undefined;
  if (first?.id) return first.id;

  const unique = Date.now().toString(36);
  const created = unwrap(
    await req("/clients", {
      method: "POST",
      token,
      body: {
        legalName: `Step49 Legal ${unique}`,
        displayName: `Step49 Display ${unique}`,
        primaryContactName: "Step49 Operator",
        primaryContactEmail: `step49-${unique}@agency.test`
      }
    }),
    "create client"
  );
  return created?.id;
}

async function main() {
  const token = await loginOperator();
  const clientId = await ensureClient(token);
  assert(typeof clientId === "string" && clientId.length > 0, "client id missing");

  const unique = Date.now().toString(36);
  const email = `step49-${unique}@example.test`;

  const created = unwrap(
    await req("/suppressions", {
      method: "POST",
      token,
      body: {
        scope: "CLIENT",
        reason: "COOLDOWN",
        clientId,
        email,
        sourceThreadId: `thread-step49-${unique}`
      }
    }),
    "create suppression"
  );
  const suppressionId = created?.id;
  assert(typeof suppressionId === "string", "suppression id missing after create");

  const listed = unwrap(
    await req(`/suppressions?scope=CLIENT&clientId=${encodeURIComponent(clientId)}&activeFlag=true`, { token }),
    "list suppressions"
  );
  assert(Array.isArray(listed) && listed.some((row) => row?.id === suppressionId), "created suppression not found in filtered list");

  const detail = unwrap(await req(`/suppressions/${encodeURIComponent(suppressionId)}`, { token }), "get suppression detail");
  assert(detail?.scope === "CLIENT", "suppression scope mismatch in detail");

  const updated = unwrap(
    await req(`/suppressions/${encodeURIComponent(suppressionId)}`, {
      method: "PATCH",
      token,
      body: {
        reason: "DO_NOT_CONTACT",
        sourceCampaignId: `campaign-step49-${unique}`
      }
    }),
    "update suppression"
  );
  assert(updated?.reason === "DO_NOT_CONTACT", "suppression reason not updated");

  const cleared = unwrap(
    await req(`/suppressions/${encodeURIComponent(suppressionId)}/clear`, {
      method: "POST",
      token,
      body: { reason: "manual review complete" }
    }),
    "clear suppression"
  );
  assert(cleared?.activeFlag === false, "suppression should be inactive after clear");

  const deleted = unwrap(
    await req(`/suppressions/${encodeURIComponent(suppressionId)}`, {
      method: "DELETE",
      token
    }),
    "delete suppression"
  );
  assert(deleted?.deleted === true, "suppression delete should return deleted=true");

  console.log("step49-suppressions-surface-smoke:ok", {
    clientId,
    suppressionId,
    updatedReason: updated?.reason,
    clearedActiveFlag: cleared?.activeFlag,
    deleted: deleted?.deleted
  });
}

main().catch((error) => {
  console.error("step49-suppressions-surface-smoke:fail", {
    message: error?.message ?? String(error)
  });
  process.exitCode = 1;
});

