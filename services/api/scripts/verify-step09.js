/* eslint-disable no-console */
const API_BASE = process.env.API_BASE ?? "http://localhost:4600/api";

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
  const clients = unwrap(await req("/clients", { token }), "list clients");
  if (!campaigns.length || !clients.length) {
    throw new Error("Missing baseline campaigns/clients for verification");
  }

  const campaign = campaigns[0];
  const clientId = clients[0].id;

  const account = unwrap(
    await req("/accounts", {
      method: "POST",
      token,
      body: {
        clientId,
        initialCampaignId: campaign.id,
        accountName: `Step09 Account ${Date.now()}`,
        websiteOrDomain: `step09-${Date.now()}.example.com`,
        geography: "US",
        accountType: "SMB",
        sourceProvenance: { source: "verify-step09" }
      }
    }),
    "create account"
  );

  const contact = unwrap(
    await req("/contacts", {
      method: "POST",
      token,
      body: {
        clientId,
        accountId: account.id,
        firstName: "Casey",
        lastName: "Suppressed",
        email: `step09-${Date.now()}@example.com`,
        buyerRoleClassification: "Head of Sales",
        location: "US",
        sourceProvenance: { source: "verify-step09" }
      }
    }),
    "create contact"
  );

  const suppression = unwrap(
    await req("/suppressions", {
      method: "POST",
      token,
      body: {
        scope: "GLOBAL",
        reason: "HARD_BOUNCE",
        contactId: contact.id,
        email: contact.email
      }
    }),
    "create global suppression"
  );

  const blockedEnrollment = unwrap(
    await req("/sequence-enrollments/placeholder-write", {
      method: "POST",
      token,
      body: {
        action: "enroll",
        payload: {
          contactId: contact.id,
          campaignId: campaign.id
        }
      }
    }),
    "attempt blocked enrollment"
  );
  if (!blockedEnrollment.blocked) {
    throw new Error(`Expected blocked enrollment, got ${JSON.stringify(blockedEnrollment)}`);
  }

  const duplicateContact = await req("/contacts", {
    method: "POST",
    token,
    body: {
      clientId,
      accountId: account.id,
      firstName: "Dupe",
      email: contact.email,
      buyerRoleClassification: "Head of Sales",
      location: "US",
      sourceProvenance: { source: "verify-step09" }
    }
  });
  if (duplicateContact.status < 400) {
    throw new Error("Expected duplicate contact rejection");
  }

  const snapshot = unwrap(
    await req("/lead-pool/snapshot", {
      method: "POST",
      token,
      body: {
        campaignId: campaign.id,
        estimatedTotalAccountsInScope: 100,
        warningRemainingThreshold: 20
      }
    }),
    "create lead pool snapshot"
  );

  const snapshots = unwrap(await req(`/lead-pool/campaign/${campaign.id}`, { token }), "list lead pool snapshots");
  if (!snapshots.some((entry) => entry.id === snapshot.id)) {
    throw new Error("Expected created lead-pool snapshot in campaign list");
  }

  const cleared = unwrap(
    await req(`/suppressions/${suppression.id}/clear`, {
      method: "POST",
      token,
      body: {
        reason: "verification cleanup"
      }
    }),
    "clear suppression"
  );

  if (cleared.activeFlag !== false) {
    throw new Error("Expected suppression activeFlag=false after clear");
  }

  console.log("Step 09 verification script completed successfully.");
  console.log(`suppressionId=${suppression.id}`);
  console.log(`leadPoolSnapshotId=${snapshot.id}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

