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

async function ensureAccountSeed(token, clientId, campaignId) {
  const existing = unwrap(await req(`/accounts?clientId=${encodeURIComponent(clientId)}&limit=20`, { token }), "list accounts");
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
        accountName: "Step28 Discovery Seed Account",
        websiteOrDomain: "step28-seed.example.com",
        geography: "US",
        accountType: "B2B",
        industrySegment: "SaaS"
      }
    }),
    "create account seed"
  );

  assert(typeof created?.id === "string", "created account seed missing id");
  return created.id;
}

async function main() {
  const token = await loginOperator();

  const campaigns = unwrap(await req("/campaigns", { token }), "list campaigns");
  assert(Array.isArray(campaigns) && campaigns.length > 0, "no campaigns available for step28 smoke");
  const campaignId = firstId(campaigns);
  assert(campaignId, "campaign missing id");

  const campaign = unwrap(await req(`/campaigns/${encodeURIComponent(campaignId)}`, { token }), "campaign detail");
  const clientId = typeof campaign?.clientId === "string" ? campaign.clientId : "";
  assert(clientId, "campaign missing clientId");

  const seedAccountId = await ensureAccountSeed(token, clientId, campaignId);

  const run = unwrap(
    await req("/contact-discovery/runs", {
      method: "POST",
      token,
      body: {
        clientId,
        campaignId,
        accountIds: [seedAccountId],
        limitPerAccount: 3,
        dryRun: false,
        enrichmentSource: "mock_contact_enrichment",
        emailVerificationSource: "mock_email_verification"
      }
    }),
    "create contact discovery run"
  );

  assert(typeof run?.id === "string", "contact discovery run missing id");
  const runId = run.id;

  const runList = unwrap(
    await req(`/contact-discovery/runs?clientId=${encodeURIComponent(clientId)}&limit=20`, { token }),
    "list contact discovery runs"
  );
  assert(Array.isArray(runList) && runList.some((row) => row.id === runId), "run not found in run list");

  const runDetail = unwrap(
    await req(`/contact-discovery/runs/${encodeURIComponent(runId)}`, { token }),
    "contact discovery run detail"
  );
  assert(runDetail?.id === runId, "run detail id mismatch");

  const candidates = unwrap(
    await req(`/contact-discovery/runs/${encodeURIComponent(runId)}/candidates?limit=200`, { token }),
    "contact discovery candidates"
  );
  assert(Array.isArray(candidates) && candidates.length > 0, "no contact candidates persisted");

  const statuses = new Set(candidates.map((candidate) => candidate.status));
  assert(statuses.has("IMPORTED"), "expected at least one IMPORTED candidate");
  assert(statuses.has("REVIEW_REQUIRED"), "expected at least one REVIEW_REQUIRED candidate");
  assert(
    statuses.has("INVALID") || statuses.has("REJECTED") || statuses.has("DUPLICATE"),
    "expected at least one INVALID/REJECTED/DUPLICATE candidate"
  );

  const reviewCandidate = candidates.find((candidate) => candidate.status === "REVIEW_REQUIRED");
  assert(reviewCandidate && typeof reviewCandidate.id === "string", "review-required candidate missing");

  const reviewResult = unwrap(
    await req(`/contact-discovery/candidates/${encodeURIComponent(reviewCandidate.id)}/review`, {
      method: "POST",
      token,
      body: {
        action: "approve",
        reason: "step28-smoke-approve"
      }
    }),
    "review approve candidate"
  );

  assert(
    reviewResult?.status === "IMPORTED" || reviewResult?.status === "REVIEW_REQUIRED",
    "approve review result should be IMPORTED or remain REVIEW_REQUIRED"
  );

  const timeline = unwrap(
    await req(
      `/event-ledger/timeline?entityType=contact_discovery_run&entityId=${encodeURIComponent(runId)}&limit=200`,
      { token }
    ),
    "event-ledger contact discovery timeline"
  );
  assert(Array.isArray(timeline) && timeline.length > 0, "missing contact discovery event-ledger evidence");

  const eventTypes = new Set(timeline.map((event) => event.eventType));
  assert(eventTypes.has("contact_discovery.contact_discovery_run_created"), "missing run created event evidence");
  assert(eventTypes.has("contact_discovery.contact_discovery_run_started"), "missing run started event evidence");
  assert(eventTypes.has("contact_discovery.contact_candidate_discovered"), "missing candidate discovered evidence");
  assert(
    eventTypes.has("contact_discovery.contact_candidate_imported") ||
      eventTypes.has("contact_discovery.contact_candidate_review_required") ||
      eventTypes.has("contact_discovery.contact_candidate_rejected"),
    "missing candidate outcome event evidence"
  );
  assert(
    eventTypes.has("contact_discovery.contact_discovery_run_completed") ||
      eventTypes.has("contact_discovery.contact_discovery_run_failed"),
    "missing run completed/failed event evidence"
  );

  console.log("step28-contact-enrichment-verification-and-sendability-pipeline:ok", {
    runId,
    clientId,
    campaignId,
    candidateCount: candidates.length,
    statuses: Array.from(statuses),
    reviewResultStatus: reviewResult?.status,
    evidenceCount: timeline.length
  });
}

main().catch((error) => {
  console.error("step28-contact-enrichment-verification-and-sendability-pipeline:failed", error);
  process.exitCode = 1;
});

