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

async function main() {
  const token = await loginOperator();

  const campaigns = unwrap(await req("/campaigns", { token }), "list campaigns");
  assert(Array.isArray(campaigns) && campaigns.length > 0, "no campaigns available for step29 smoke");
  const campaignId = firstId(campaigns);
  assert(campaignId, "campaign missing id");

  const campaign = unwrap(await req(`/campaigns/${encodeURIComponent(campaignId)}`, { token }), "campaign detail");
  const clientId = typeof campaign?.clientId === "string" ? campaign.clientId : "";
  assert(clientId, "campaign missing clientId");

  const accounts = unwrap(await req(`/accounts?clientId=${encodeURIComponent(clientId)}&limit=10`, { token }), "list accounts");
  assert(Array.isArray(accounts) && accounts.length > 0, "no canonical accounts available for step29 smoke");
  const accountId = firstId(accounts);
  assert(accountId, "account missing id");

  const discoveryRun = unwrap(
    await req("/contact-discovery/runs", {
      method: "POST",
      token,
      body: {
        clientId,
        campaignId,
        accountIds: [accountId],
        limitPerAccount: 3,
        dryRun: false,
        enrichmentSource: "mock_contact_enrichment",
        emailVerificationSource: "mock_email_verification"
      }
    }),
    "create contact discovery run"
  );

  assert(typeof discoveryRun?.id === "string", "contact discovery run missing id");

  const candidates = unwrap(
    await req(`/contact-discovery/runs/${encodeURIComponent(discoveryRun.id)}/candidates?limit=200`, { token }),
    "list contact discovery candidates"
  );
  assert(Array.isArray(candidates) && candidates.length > 0, "no contact candidates for step29 smoke");

  const target =
    candidates.find((row) => row.buyerRoleClassification === "unknown") ??
    candidates.find((row) => typeof row.id === "string") ??
    null;
  assert(target && typeof target.id === "string", "unable to select contact candidate for llm assist");

  const runAssist = unwrap(
    await req(`/ingestion-llm-assist/contact-candidates/${encodeURIComponent(target.id)}/run`, {
      method: "POST",
      token,
      body: {
        dryRun: false
      }
    }),
    "run contact llm assist"
  );

  assert(typeof runAssist?.id === "string", "llm assist response missing candidate id");

  const merged = unwrap(
    await req(`/ingestion-llm-assist/contact-candidates/${encodeURIComponent(target.id)}`, { token }),
    "get llm merged candidate view"
  );

  assert(merged && typeof merged === "object", "merged candidate view missing");
  assert(merged.sourceBackedFacts && typeof merged.sourceBackedFacts === "object", "missing source-backed facts section");
  assert(merged.inferredFields && typeof merged.inferredFields === "object", "missing inferred fields section");

  const supportStatus = merged.supportStatus?.status;
  assert(typeof supportStatus === "string", "missing required-field support status");
  assert(
    supportStatus === "REVIEW_REQUIRED" || supportStatus === "INSUFFICIENT" || merged.llmAssistStatus === "REVIEW_REQUIRED",
    "candidate should require review when required-field support is not fully sufficient"
  );

  const reviewQueue = unwrap(
    await req(`/ingestion-llm-assist/contact-candidates/review-queue?clientId=${encodeURIComponent(clientId)}&limit=200`, { token }),
    "llm review queue"
  );
  assert(Array.isArray(reviewQueue), "review queue should return array");
  assert(reviewQueue.length > 0, "expected at least one review-required llm candidate");

  const timeline = unwrap(
    await req(`/event-ledger/timeline?entityType=contact_candidate&entityId=${encodeURIComponent(target.id)}&limit=200`, { token }),
    "contact candidate event timeline"
  );
  assert(Array.isArray(timeline) && timeline.length > 0, "missing event ledger entries for llm assist candidate");

  const eventTypes = new Set(timeline.map((event) => event.eventType));
  assert(eventTypes.has("ingestion_llm_assist.llm_assist_started"), "missing llm_assist_started event");
  assert(
    eventTypes.has("ingestion_llm_assist.llm_assist_completed") ||
      eventTypes.has("ingestion_llm_assist.llm_assist_review_required") ||
      eventTypes.has("ingestion_llm_assist.llm_assist_failed"),
    "missing llm assist outcome event"
  );

  console.log("step29-llm-assist-provenance-aware-scoring-and-exception-review:ok", {
    candidateId: target.id,
    supportStatus,
    llmAssistStatus: merged.llmAssistStatus,
    reviewQueueCount: reviewQueue.length,
    eventCount: timeline.length
  });
}

main().catch((error) => {
  console.error("step29-llm-assist-provenance-aware-scoring-and-exception-review:failed", error);
  process.exitCode = 1;
});

