/* eslint-disable no-console */

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:4000";
const OPERATOR_EMAIL = process.env.STEP50_OPERATOR_EMAIL ?? "operator@agency.test";
const OPERATOR_PASSWORD = process.env.STEP50_OPERATOR_PASSWORD ?? "Password123!";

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

function pickByStatus(rows, status) {
  return Array.isArray(rows) ? rows.find((row) => row?.status === status && typeof row?.id === "string") : undefined;
}

async function main() {
  const token = await loginOperator();

  const campaigns = unwrap(await req("/campaigns", { token }), "list campaigns");
  assert(Array.isArray(campaigns) && campaigns.length > 0, "no campaigns available");

  const activeCampaign = pickByStatus(campaigns, "ACTIVE");
  assert(activeCampaign?.id, "no ACTIVE campaign available for sequence enrollment operations");
  const enrollmentCampaignId = activeCampaign.id;
  const clientId = activeCampaign.clientId;
  assert(typeof clientId === "string" && clientId.length > 0, "active campaign missing clientId");

  const contacts = unwrap(await req(`/contacts?clientId=${encodeURIComponent(clientId)}&limit=50`, { token }), "list contacts");
  const contact = Array.isArray(contacts) ? contacts.find((row) => typeof row?.id === "string") : undefined;
  assert(contact?.id, "no contact available for active campaign client");

  const identities = unwrap(await req("/sending-identities", { token }), "list sending identities");
  const identity = Array.isArray(identities)
    ? identities.find(
        (row) => typeof row?.id === "string" && row?.clientId === clientId && (row?.status === "ACTIVE" || row?.status === "WARM")
      )
    : undefined;
  assert(identity?.id, "no active/warm sending identity available for active campaign client");

  const enrolled = unwrap(
    await req("/sequence-enrollments/enroll", {
      method: "POST",
      token,
      body: {
        campaignId: enrollmentCampaignId,
        contactId: contact.id,
        sendingIdentityId: identity.id,
        allowedSendDays: ["TUESDAY", "WEDNESDAY", "THURSDAY"],
        sendWindowLocalStart: "09:00",
        sendWindowLocalEnd: "17:00"
      }
    }),
    "enroll sequence contact"
  );
  assert(enrolled?.enrolled === true || enrolled?.blocked === true, "unexpected enroll response shape");

  const listed = unwrap(
    await req(`/sequence-enrollments?campaignId=${encodeURIComponent(enrollmentCampaignId)}&limit=50`, { token }),
    "list sequence enrollments"
  );
  assert(Array.isArray(listed), "sequence enrollment list should return an array");

  const enrollmentId = enrolled?.enrollmentId;
  if (typeof enrollmentId === "string" && enrollmentId.length > 0) {
    const detail = unwrap(await req(`/sequence-enrollments/${encodeURIComponent(enrollmentId)}`, { token }), "sequence enrollment detail");
    assert(detail?.id === enrollmentId, "enrollment detail id mismatch");
  }

  const enqueue = unwrap(
    await req("/sequence-enrollments/enqueue-due-work", {
      method: "POST",
      token,
      body: { reason: "step50_smoke" }
    }),
    "enqueue due work"
  );
  assert(enqueue?.queued === true, "enqueue due work should return queued=true");

  const completableCampaign = pickByStatus(campaigns, "PAUSED") ?? activeCampaign;
  const completed = unwrap(
    await req(`/campaigns/${encodeURIComponent(completableCampaign.id)}/complete`, {
      method: "POST",
      token
    }),
    "complete campaign"
  );
  assert(completed?.status === "COMPLETED", "campaign status should be COMPLETED after complete action");

  console.log("step50-campaign-complete-and-sequence-enrollment-operations-smoke:ok", {
    enrollmentCampaignId,
    enrollmentId: typeof enrollmentId === "string" ? enrollmentId : null,
    enqueueJobId: enqueue?.jobId,
    completedCampaignId: completableCampaign.id,
    completedStatus: completed?.status
  });
}

main().catch((error) => {
  console.error("step50-campaign-complete-and-sequence-enrollment-operations-smoke:fail", {
    message: error?.message ?? String(error)
  });
  process.exitCode = 1;
});

