/* eslint-disable no-console */

const API_BASE = process.env.API_BASE ?? "http://localhost:4000/api";
const OPERATOR_EMAIL = process.env.OPERATOR_EMAIL ?? "admin@agencyos.local";
const OPERATOR_PASSWORD = process.env.OPERATOR_PASSWORD ?? "OperatorPass123!";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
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

  return {
    ok: response.ok,
    status: response.status,
    requestId: response.headers.get("x-request-id") ?? null,
    json
  };
}

function unwrap(res, label) {
  if (!res.ok) {
    throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.json)}`);
  }
  return res.json?.data;
}

async function loginOperator() {
  const response = await req("/auth/login", {
    method: "POST",
    body: {
      principalType: "operator",
      email: OPERATOR_EMAIL,
      password: OPERATOR_PASSWORD
    }
  });
  const data = unwrap(response, "operator login");
  assert(typeof data?.accessToken === "string", "operator login missing accessToken");
  return data.accessToken;
}

function firstId(rows) {
  return Array.isArray(rows) && rows[0] && typeof rows[0].id === "string" ? rows[0].id : "";
}

async function ensureDuplicateSeedAccount(token, clientId, campaignId) {
  const existing = unwrap(await req(`/accounts?clientId=${encodeURIComponent(clientId)}&q=duplicate.example.com&limit=20`, { token }), "list duplicate seed account");
  if (Array.isArray(existing) && existing.length > 0) {
    return existing[0].id;
  }

  const created = unwrap(
    await req("/accounts", {
      method: "POST",
      token,
      body: {
        clientId,
        initialCampaignId: campaignId,
        accountName: "Duplicate Seed Account",
        websiteOrDomain: "duplicate.example.com",
        geography: "US",
        accountType: "B2B",
        industrySegment: "SaaS"
      }
    }),
    "create duplicate seed account"
  );

  assert(typeof created?.id === "string", "created duplicate seed account missing id");
  return created.id;
}

async function main() {
  const token = await loginOperator();
  const campaigns = unwrap(await req("/campaigns", { token }), "list campaigns");
  assert(Array.isArray(campaigns) && campaigns.length > 0, "no campaigns available for step27 smoke");
  const campaignId = firstId(campaigns);
  assert(campaignId, "campaign missing id");

  const campaign = unwrap(await req(`/campaigns/${encodeURIComponent(campaignId)}`, { token }), "campaign detail");
  const clientId = typeof campaign?.clientId === "string" ? campaign.clientId : "";
  assert(clientId, "campaign missing clientId");

  const duplicateSeedAccountId = await ensureDuplicateSeedAccount(token, clientId, campaignId);

  const run = unwrap(
    await req("/ingestion/account-runs", {
      method: "POST",
      token,
      body: {
        clientId,
        campaignId,
        primarySource: "mock_primary_account_source",
        secondaryValidationSources: ["mock_secondary_validation"],
        limit: 10,
        dryRun: false
      }
    }),
    "create ingestion account run"
  );

  assert(typeof run?.id === "string", "ingestion run missing id");
  const runId = run.id;

  const runList = unwrap(await req(`/ingestion/account-runs?clientId=${encodeURIComponent(clientId)}&limit=20`, { token }), "list ingestion runs");
  assert(Array.isArray(runList) && runList.some((row) => row.id === runId), "run not found in run list");

  const runDetail = unwrap(await req(`/ingestion/account-runs/${encodeURIComponent(runId)}`, { token }), "ingestion run detail");
  assert(runDetail?.id === runId, "run detail id mismatch");
  assert(Array.isArray(runDetail?.sourceExecutions) && runDetail.sourceExecutions.length > 0, "run detail missing source executions");

  const candidates = unwrap(await req(`/ingestion/account-runs/${encodeURIComponent(runId)}/candidates?limit=200`, { token }), "ingestion candidates");
  assert(Array.isArray(candidates) && candidates.length > 0, "no candidates persisted");

  const statuses = new Set(candidates.map((candidate) => candidate.status));
  assert(statuses.has("IMPORTED"), "expected at least one IMPORTED candidate");
  assert(statuses.has("DUPLICATE") || statuses.has("REJECTED"), "expected at least one DUPLICATE or REJECTED candidate");

  const duplicateCandidate = candidates.find((candidate) => candidate.status === "DUPLICATE");
  if (duplicateCandidate) {
    assert(duplicateCandidate.linkedAccountId === duplicateSeedAccountId || typeof duplicateCandidate.linkedAccountId === "string", "duplicate candidate missing linkedAccountId");
  }

  const timeline = unwrap(
    await req(`/event-ledger/timeline?entityType=ingestion_run&entityId=${encodeURIComponent(runId)}&limit=200`, { token }),
    "event-ledger ingestion timeline"
  );
  assert(Array.isArray(timeline) && timeline.length > 0, "missing event-ledger evidence");

  const eventTypes = new Set(timeline.map((event) => event.eventType));
  assert(eventTypes.has("ingestion.account_ingestion_run_created"), "missing run created event evidence");
  assert(eventTypes.has("ingestion.account_ingestion_source_started"), "missing source started event evidence");
  assert(eventTypes.has("ingestion.account_ingestion_source_completed"), "missing source completed event evidence");
  assert(eventTypes.has("ingestion.account_candidate_discovered"), "missing candidate discovered event evidence");
  assert(eventTypes.has("ingestion.account_candidate_imported") || eventTypes.has("ingestion.account_candidate_deduplicated"), "missing import or dedupe event evidence");
  assert(
    eventTypes.has("ingestion.account_ingestion_run_completed") || eventTypes.has("ingestion.account_ingestion_run_failed"),
    "missing run completed/failed event evidence"
  );

  console.log("step27-account-source-adapters-and-canonical-account-ingestion:ok", {
    runId,
    clientId,
    campaignId,
    candidateCount: candidates.length,
    statuses: Array.from(statuses),
    evidenceCount: timeline.length
  });
}

main().catch((error) => {
  console.error("step27-account-source-adapters-and-canonical-account-ingestion:failed", error);
  process.exitCode = 1;
});

