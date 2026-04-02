/* eslint-disable no-console */

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:4000";
const OPERATOR_EMAIL = process.env.STEP47_OPERATOR_EMAIL ?? "operator@agency.test";
const OPERATOR_PASSWORD = process.env.STEP47_OPERATOR_PASSWORD ?? "Password123!";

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
  const first = Array.isArray(clients) ? clients.find((item) => typeof item?.id === "string") : undefined;
  if (first?.id) return first.id;

  const unique = Date.now().toString(36);
  const created = unwrap(
    await req("/clients", {
      method: "POST",
      token,
      body: {
        legalName: `Step47 Legal ${unique}`,
        displayName: `Step47 Display ${unique}`,
        primaryContactName: "Step47 Operator",
        primaryContactEmail: `step47-${unique}@agency.test`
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
  const created = unwrap(
    await req("/client-profiles", {
      method: "POST",
      token,
      body: {
        clientId,
        serviceGeographies: ["US", "CA"],
        buyerRoleTargets: ["VP_MARKETING"],
        activeFlag: true,
        allowedSendDays: ["TUESDAY", "WEDNESDAY", "THURSDAY"],
        allowedSendWindowStartLocal: "09:00",
        allowedSendWindowEndLocal: "17:00",
        replySlaMinutes: 30,
        maxNewContactsPerDay: 20,
        manualReviewThreshold: 0.5
      }
    }),
    "create profile"
  );

  const profileId = created?.id;
  assert(typeof profileId === "string", "profile id missing after create");

  const listed = unwrap(await req(`/client-profiles/client/${encodeURIComponent(clientId)}`, { token }), "list profiles");
  assert(Array.isArray(listed) && listed.some((row) => row?.id === profileId), "created profile not in client profile list");

  const updated = unwrap(
    await req(`/client-profiles/${encodeURIComponent(profileId)}`, {
      method: "PATCH",
      token,
      body: {
        allowedSendDays: ["MONDAY", "TUESDAY"],
        allowedSendWindowStartLocal: "08:30",
        allowedSendWindowEndLocal: "16:30"
      }
    }),
    "update profile"
  );
  assert(updated?.allowedSendWindowStartLocal === "08:30", "profile window start not updated");

  const activated = unwrap(
    await req(`/client-profiles/${encodeURIComponent(profileId)}/activate`, {
      method: "POST",
      token
    }),
    "activate profile"
  );
  assert(activated?.activeFlag === true, "profile should be active after activation");

  const deleted = unwrap(
    await req(`/client-profiles/${encodeURIComponent(profileId)}`, {
      method: "DELETE",
      token
    }),
    "delete profile"
  );
  assert(deleted?.deleted === true, "profile delete should return deleted=true");

  console.log("step47-client-profile-management-smoke:ok", {
    clientId,
    profileId,
    updatedWindowStart: updated?.allowedSendWindowStartLocal,
    updatedWindowEnd: updated?.allowedSendWindowEndLocal,
    activated: activated?.activeFlag,
    deleted: deleted?.deleted
  });
}

main().catch((error) => {
  console.error("step47-client-profile-management-smoke:fail", {
    message: error?.message ?? String(error)
  });
  process.exitCode = 1;
});

