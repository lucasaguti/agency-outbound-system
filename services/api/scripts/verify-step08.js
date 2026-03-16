/* eslint-disable no-console */
const API_BASE = process.env.API_BASE ?? "http://localhost:4500/api";

async function req(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "content-type": "application/json",
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {})
    },
    method: options.method ?? "GET",
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const json = await response.json().catch(() => ({}));
  return {
    ok: response.ok,
    status: response.status,
    body: json
  };
}

function unwrap(res, label) {
  if (!res.ok || !res.body?.success) {
    throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return res.body.data;
}

async function main() {
  const login = await req("/auth/login", {
    method: "POST",
    body: {
      email: "admin@agencyos.local",
      password: "OperatorPass123!",
      principalType: "operator"
    }
  });
  const auth = unwrap(login, "login");
  const token = auth.accessToken;

  const campaigns = unwrap(await req("/campaigns", { token }), "list campaigns");
  if (!campaigns.length) {
    throw new Error("No campaign found for Step 08 verification");
  }
  const campaign = campaigns[0];

  const clients = unwrap(await req("/clients", { token }), "list clients");
  if (!clients.length) {
    throw new Error("No client found for Step 08 verification");
  }
  const clientId = clients[0].id;

  const account = unwrap(
    await req("/accounts", {
      method: "POST",
      token,
      body: {
        clientId,
        initialCampaignId: campaign.id,
        accountName: `Step08 Account ${Date.now()}`,
        websiteOrDomain: `step08-${Date.now()}.example.com`,
        geography: "US",
        accountType: "SMB",
        sourceProvenance: { source: "manual-import", actor: "verify-step08" }
      }
    }),
    "create account"
  );

  const goodContact = unwrap(
    await req("/contacts", {
      method: "POST",
      token,
      body: {
        clientId,
        accountId: account.id,
        firstName: "Alex",
        lastName: "Qualified",
        email: `step08-good-${Date.now()}@example.com`,
        buyerRoleClassification: "Head of Sales",
        location: "US",
        sourceProvenance: { source: "csv", file: "step08.csv" },
        confidenceScore: 0.91
      }
    }),
    "create sendable contact"
  );

  if (goodContact.sendableStatus !== "SENDABLE") {
    throw new Error(`Expected SENDABLE contact, got ${goodContact.sendableStatus}`);
  }

  const borderlineContact = unwrap(
    await req("/contacts", {
      method: "POST",
      token,
      body: {
        clientId,
        accountId: account.id,
        firstName: "Jamie",
        email: `step08-borderline-${Date.now()}@example.com`,
        buyerRoleClassification: "Operations",
        location: "US"
      }
    }),
    "create borderline contact"
  );

  if (borderlineContact.sendableStatus !== "PENDING_REVIEW") {
    throw new Error(`Expected PENDING_REVIEW contact, got ${borderlineContact.sendableStatus}`);
  }

  const guardrailReject = await req("/lead-qualification/evaluate", {
    method: "POST",
    token,
    body: {
      campaignId: campaign.id,
      contactId: goodContact.id,
      confidenceScore: 0.95,
      icpDefinition: {
        geographies: ["US"],
        buyerRoles: ["Head of Sales"],
        accountTypes: ["SMB"]
      }
    }
  });

  if (guardrailReject.status < 400) {
    throw new Error(`Expected ICP guardrail rejection, got ${guardrailReject.status}`);
  }

  const approved = unwrap(
    await req("/lead-qualification/evaluate", {
      method: "POST",
      token,
      body: {
        campaignId: campaign.id,
        contactId: goodContact.id,
        confidenceScore: 0.95,
        icpDefinition: {
          geographies: ["US"],
          buyerRoles: ["Head of Sales"],
          accountTypes: ["SMB"],
          industries: ["Marketing Agencies"]
        },
        sourceProvenance: { source: "api", jobId: "verify-step08" }
      }
    }),
    "evaluate approved lead"
  );

  if (approved.qualificationResult !== "APPROVED") {
    throw new Error(`Expected APPROVED qualification, got ${approved.qualificationResult}`);
  }

  const reviewRequired = unwrap(
    await req("/lead-qualification/evaluate", {
      method: "POST",
      token,
      body: {
        campaignId: campaign.id,
        contactId: goodContact.id,
        confidenceScore: 0.55,
        icpDefinition: {
          geographies: ["US"],
          buyerRoles: ["Head of Sales"],
          accountTypes: ["SMB"],
          industries: ["Marketing Agencies"]
        }
      }
    }),
    "evaluate review-required lead"
  );

  if (reviewRequired.qualificationResult !== "REVIEW_REQUIRED") {
    throw new Error(`Expected REVIEW_REQUIRED qualification, got ${reviewRequired.qualificationResult}`);
  }

  const queue = unwrap(await req("/lead-qualification/review-queue/list", { token }), "get review queue");
  if (!queue.some((entry) => entry.id === reviewRequired.id)) {
    throw new Error("Expected review-required record in review queue");
  }

  const reviewed = unwrap(
    await req(`/lead-qualification/${reviewRequired.id}/review`, {
      method: "PATCH",
      token,
      body: {
        qualificationResult: "REJECTED",
        reviewReason: "Manual QA rejection"
      }
    }),
    "review qualification"
  );

  if (reviewed.qualificationResult !== "REJECTED") {
    throw new Error(`Expected REJECTED after manual review, got ${reviewed.qualificationResult}`);
  }

  console.log("Step 08 verification script completed successfully.");
  console.log(`accountId=${account.id}`);
  console.log(`approvedRecordId=${approved.id}`);
  console.log(`reviewedRecordId=${reviewed.id}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

