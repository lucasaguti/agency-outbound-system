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

  return { ok: response.ok, status: response.status, json };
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
  assert(Array.isArray(campaigns) && campaigns.length > 0, "no campaigns available for step40 smoke");
  const campaignId = firstId(campaigns);
  assert(campaignId, "campaign missing id");

  const campaign = unwrap(await req(`/campaigns/${encodeURIComponent(campaignId)}`, { token }), "campaign detail");
  const clientId = typeof campaign?.clientId === "string" ? campaign.clientId : "";
  assert(clientId, "campaign missing clientId");

  const duplicateAccounts = unwrap(
    await req(`/ingestion/research/duplicates/accounts?clientId=${encodeURIComponent(clientId)}&limit=50`, { token }),
    "list duplicate accounts"
  );
  assert(Array.isArray(duplicateAccounts), "duplicate accounts should be array");

  const duplicateContacts = unwrap(
    await req(`/ingestion/research/duplicates/contacts?clientId=${encodeURIComponent(clientId)}&limit=50`, { token }),
    "list duplicate contacts"
  );
  assert(Array.isArray(duplicateContacts), "duplicate contacts should be array");

  const runs = unwrap(
    await req(`/ingestion/research/runs?clientId=${encodeURIComponent(clientId)}&limit=20`, { token }),
    "list research runs"
  );
  assert(Array.isArray(runs), "research runs should be array");

  const runId = firstId(runs);
  let mergeAccountResult = null;
  let mergeContactResult = null;
  let reviewResult = null;
  let provenanceRows = [];

  if (runId) {
    const run = unwrap(await req(`/ingestion/research/runs/${encodeURIComponent(runId)}`, { token }), "run detail");

    const accountHypotheses = Array.isArray(run?.accountHypotheses) ? run.accountHypotheses : [];
    const contactHypotheses = Array.isArray(run?.contactHypotheses) ? run.contactHypotheses : [];

    const accountHypothesis = accountHypotheses.find((row) => typeof row?.id === "string");
    const contactHypothesis = contactHypotheses.find((row) => typeof row?.id === "string");

    if (accountHypothesis && typeof accountHypothesis.canonicalAccountId === "string" && accountHypothesis.canonicalAccountId.length > 0) {
      mergeAccountResult = unwrap(
        await req("/ingestion/research/merge/account", {
          method: "POST",
          token,
          body: {
            accountHypothesisId: accountHypothesis.id,
            canonicalAccountId: accountHypothesis.canonicalAccountId,
            decisionReason: "step40_smoke_merge_account"
          }
        }),
        "merge account"
      );
      assert(typeof mergeAccountResult?.id === "string", "merge account should return decision id");
    }

    if (contactHypothesis && typeof contactHypothesis.canonicalContactId === "string" && contactHypothesis.canonicalContactId.length > 0) {
      mergeContactResult = unwrap(
        await req("/ingestion/research/merge/contact", {
          method: "POST",
          token,
          body: {
            contactHypothesisId: contactHypothesis.id,
            canonicalContactId: contactHypothesis.canonicalContactId,
            decisionReason: "step40_smoke_merge_contact"
          }
        }),
        "merge contact"
      );
      assert(typeof mergeContactResult?.id === "string", "merge contact should return decision id");
    }

    if (contactHypothesis && typeof contactHypothesis.id === "string") {
      reviewResult = unwrap(
        await req("/ingestion/research/review/decision", {
          method: "POST",
          token,
          body: {
            candidateType: "CONTACT_HYPOTHESIS",
            candidateId: contactHypothesis.id,
            action: "approve",
            reason: "step40_smoke_review"
          }
        }),
        "review decision"
      );
      assert(reviewResult?.action === "approve", "review decision should approve");

      provenanceRows = unwrap(
        await req(
          `/ingestion/research/provenance?candidateType=CONTACT_HYPOTHESIS&candidateId=${encodeURIComponent(contactHypothesis.id)}`,
          { token }
        ),
        "candidate provenance"
      );
      assert(Array.isArray(provenanceRows), "provenance rows should be array");
    }
  }

  console.log("step40-cross-lane-canonicalization-dedupe-and-provenance-controls:ok", {
    clientId,
    campaignId,
    duplicateAccountCount: duplicateAccounts.length,
    duplicateContactCount: duplicateContacts.length,
    mergeAccountDecisionId: mergeAccountResult?.id ?? null,
    mergeContactDecisionId: mergeContactResult?.id ?? null,
    reviewAction: reviewResult?.action ?? null,
    provenanceCount: Array.isArray(provenanceRows) ? provenanceRows.length : 0
  });
}

main().catch((error) => {
  console.error("step40-cross-lane-canonicalization-dedupe-and-provenance-controls:failed", error);
  process.exitCode = 1;
});

