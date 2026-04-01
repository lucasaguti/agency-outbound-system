/* eslint-disable no-console */

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:4000";
const OPERATOR_EMAIL = process.env.STEP45_OPERATOR_EMAIL ?? "operator@agency.test";
const OPERATOR_PASSWORD = process.env.STEP45_OPERATOR_PASSWORD ?? "Password123!";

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

async function ensureClient(token) {
  const clients = unwrap(await req("/clients", { token }), "list clients");
  let clientId = firstClientId(clients);
  if (!clientId) {
    const unique = Date.now().toString(36);
    const created = unwrap(
      await req("/clients", {
        method: "POST",
        token,
        body: {
          legalName: `Step45 Legal ${unique}`,
          displayName: `Step45 Display ${unique}`,
          primaryContactName: "Step45 Operator",
          primaryContactEmail: `step45-${unique}@agency.test`
        }
      }),
      "create client"
    );
    clientId = typeof created?.id === "string" ? created.id : "";
  }

  assert(Boolean(clientId), "client id missing");
  return clientId;
}

async function main() {
  const token = await loginOperator();
  const clientId = await ensureClient(token);

  const onboarding = unwrap(await req(`/clients/${encodeURIComponent(clientId)}/onboarding`, { token }), "get onboarding");
  const dependencySummaries = onboarding?.dependencySummaries;
  assert(dependencySummaries && typeof dependencySummaries === "object", "dependencySummaries missing");
  assert(dependencySummaries.profile && typeof dependencySummaries.profile === "object", "profile summary missing");
  assert(dependencySummaries.identities && typeof dependencySummaries.identities === "object", "identity summary missing");
  assert(dependencySummaries.mapping && typeof dependencySummaries.mapping === "object", "mapping summary missing");
  assert(dependencySummaries.campaignUsage && typeof dependencySummaries.campaignUsage === "object", "campaign usage missing");

  const campaignSummary = onboarding?.campaignSummary;
  assert(campaignSummary && typeof campaignSummary === "object", "campaign summary missing");
  assert(typeof campaignSummary.activeCampaignCount === "number", "activeCampaignCount missing");
  assert(typeof campaignSummary.draftCampaignCount === "number", "draftCampaignCount missing");

  console.log("step45-client-linkage-entrypoints-smoke:ok", {
    clientId,
    profileTotal: dependencySummaries.profile.totalProfiles,
    identityLaunchReady: dependencySummaries.identities.launchReadyCount,
    mappingConfigured: dependencySummaries.mapping.mappingConfigured,
    campaignTotal: dependencySummaries.campaignUsage.totalCampaigns,
    activeCampaignCount: campaignSummary.activeCampaignCount,
    draftCampaignCount: campaignSummary.draftCampaignCount
  });
}

main().catch((error) => {
  console.error("step45-client-linkage-entrypoints-smoke:fail", { message: error?.message ?? String(error) });
  process.exitCode = 1;
});

