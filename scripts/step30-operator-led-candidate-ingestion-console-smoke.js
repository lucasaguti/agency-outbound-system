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
  assert(Array.isArray(campaigns) && campaigns.length > 0, "no campaigns available for step30 smoke");
  const campaignId = firstId(campaigns);
  assert(campaignId, "campaign missing id");

  const campaign = unwrap(await req(`/campaigns/${encodeURIComponent(campaignId)}`, { token }), "campaign detail");
  const clientId = typeof campaign?.clientId === "string" ? campaign.clientId : "";
  assert(clientId, "campaign missing clientId");

  const accountRun = unwrap(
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
    "create account ingestion run"
  );
  assert(typeof accountRun?.id === "string", "account run missing id");

  const accountRunDetail = unwrap(await req(`/ingestion/account-runs/${encodeURIComponent(accountRun.id)}`, { token }), "account run detail");
  assert(accountRunDetail?.id === accountRun.id, "account run detail id mismatch");

  const accountCandidates = unwrap(
    await req(`/ingestion/account-runs/${encodeURIComponent(accountRun.id)}/candidates?limit=250`, { token }),
    "list account candidates"
  );
  assert(Array.isArray(accountCandidates) && accountCandidates.length > 0, "no account candidates");

  const importedAccountCandidate = accountCandidates.find((row) => row.status === "IMPORTED") ?? accountCandidates[0];
  assert(typeof importedAccountCandidate?.id === "string", "account candidate id missing");

  const accountCandidateDetail = unwrap(
    await req(`/ingestion/account-candidates/${encodeURIComponent(importedAccountCandidate.id)}`, { token }),
    "account candidate detail"
  );
  assert(accountCandidateDetail?.id === importedAccountCandidate.id, "account candidate detail id mismatch");

  const importedAccountId =
    typeof importedAccountCandidate?.linkedAccountId === "string"
      ? importedAccountCandidate.linkedAccountId
      : typeof accountCandidateDetail?.linkedAccountId === "string"
        ? accountCandidateDetail.linkedAccountId
        : "";
  assert(importedAccountId, "missing imported account id to run contact discovery");

  const contactRun = unwrap(
    await req("/contact-discovery/runs", {
      method: "POST",
      token,
      body: {
        clientId,
        campaignId,
        accountIds: [importedAccountId],
        limitPerAccount: 3,
        dryRun: false,
        enrichmentSource: "mock_contact_enrichment",
        emailVerificationSource: "mock_email_verification"
      }
    }),
    "create contact discovery run"
  );
  assert(typeof contactRun?.id === "string", "contact run missing id");

  const contactRunDetail = unwrap(await req(`/contact-discovery/runs/${encodeURIComponent(contactRun.id)}`, { token }), "contact run detail");
  assert(contactRunDetail?.id === contactRun.id, "contact run detail id mismatch");

  const contactCandidates = unwrap(
    await req(`/contact-discovery/runs/${encodeURIComponent(contactRun.id)}/candidates?limit=250`, { token }),
    "list contact candidates"
  );
  assert(Array.isArray(contactCandidates) && contactCandidates.length > 0, "no contact candidates");

  const reviewTarget =
    contactCandidates.find((row) => row.status === "REVIEW_REQUIRED") ?? contactCandidates.find((row) => typeof row.id === "string") ?? null;
  assert(reviewTarget && typeof reviewTarget.id === "string", "missing contact candidate for llm assist/review");

  const llmRun = unwrap(
    await req(`/ingestion-llm-assist/contact-candidates/${encodeURIComponent(reviewTarget.id)}/run`, {
      method: "POST",
      token,
      body: { dryRun: false }
    }),
    "run llm assist"
  );
  assert(typeof llmRun?.id === "string", "llm run candidate id missing");

  const llmMerged = unwrap(
    await req(`/ingestion-llm-assist/contact-candidates/${encodeURIComponent(reviewTarget.id)}`, { token }),
    "llm merged candidate view"
  );
  assert(llmMerged && typeof llmMerged === "object", "missing llm merged view");

  const llmQueue = unwrap(
    await req(`/ingestion-llm-assist/contact-candidates/review-queue?clientId=${encodeURIComponent(clientId)}&limit=200`, { token }),
    "llm review queue"
  );
  assert(Array.isArray(llmQueue), "llm queue should be array");

  const inQueue = llmQueue.find((row) => row.id === reviewTarget.id);
  if (inQueue) {
    const override = unwrap(
      await req(`/ingestion-llm-assist/contact-candidates/${encodeURIComponent(reviewTarget.id)}/override`, {
        method: "POST",
        token,
        body: {
          action: "approve",
          reason: "step30_smoke_operator_override"
        }
      }),
      "llm override approve"
    );
    assert(typeof override?.id === "string", "override response missing id");
  }

  const contactCandidateDetail = unwrap(
    await req(`/contact-discovery/candidates/${encodeURIComponent(reviewTarget.id)}`, { token }),
    "contact candidate detail"
  );
  assert(contactCandidateDetail?.id === reviewTarget.id, "contact candidate detail id mismatch");

  const sendableSummary = unwrap(
    await req(`/ingestion-llm-assist/sendable-summary?clientId=${encodeURIComponent(clientId)}&campaignId=${encodeURIComponent(campaignId)}&limit=300`, {
      token
    }),
    "sendable summary"
  );

  assert(sendableSummary && typeof sendableSummary === "object", "sendable summary missing");
  assert(Array.isArray(sendableSummary.contacts), "sendable summary contacts must be array");

  const runTimeline = unwrap(
    await req(`/event-ledger/timeline?entityType=contact_discovery_run&entityId=${encodeURIComponent(contactRun.id)}&limit=200`, { token }),
    "contact discovery run timeline"
  );
  assert(Array.isArray(runTimeline) && runTimeline.length > 0, "missing contact discovery timeline evidence");

  console.log("step30-operator-led-candidate-ingestion-console:ok", {
    campaignId,
    clientId,
    accountRunId: accountRun.id,
    contactRunId: contactRun.id,
    accountCandidateCount: accountCandidates.length,
    contactCandidateCount: contactCandidates.length,
    llmQueueCount: llmQueue.length,
    sendableCount: sendableSummary?.summary?.totalSendable ?? sendableSummary.contacts.length,
    runTimelineCount: runTimeline.length,
    llmAssistStatus: llmMerged.llmAssistStatus
  });
}

main().catch((error) => {
  console.error("step30-operator-led-candidate-ingestion-console:failed", error);
  process.exitCode = 1;
});

