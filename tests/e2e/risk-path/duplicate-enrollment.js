const { req, unwrap, loginOperator, assert } = require("../_shared/http");

async function main() {
  const token = await loginOperator();

  const campaigns = unwrap(await req("/campaigns", { token }), "list campaigns");
  const activeCampaign = campaigns.find((campaign) => campaign.status === "ACTIVE") ?? campaigns[0];
  assert(activeCampaign, "No campaign found for duplicate-enrollment test");

  const identities = unwrap(await req("/sending-identities", { token }), "list sending identities");
  const identity =
    identities.find((item) => item.clientId === activeCampaign.clientId && ["ACTIVE", "WARMING", "AUTHENTICATED"].includes(item.status)) ??
    identities[0];
  assert(identity, "No sending identity available for duplicate-enrollment test");

  const account = unwrap(
    await req("/accounts", {
      method: "POST",
      token,
      body: {
        clientId: activeCampaign.clientId,
        initialCampaignId: activeCampaign.id,
        accountName: `Step16 Duplicate Enrollment Account ${Date.now()}`,
        websiteOrDomain: `step16-dup-${Date.now()}.example.com`,
        geography: "US",
        accountType: "SMB",
        sourceProvenance: { source: "step16-risk" }
      }
    }),
    "create account for duplicate enrollment"
  );

  const contact = unwrap(
    await req("/contacts", {
      method: "POST",
      token,
      body: {
        clientId: activeCampaign.clientId,
        accountId: account.id,
        firstName: "Duplicate",
        lastName: "Enrollment",
        email: `step16-dup-${Date.now()}@example.com`,
        buyerRoleClassification: "Head of Sales",
        location: "US",
        sourceProvenance: { source: "step16-risk" }
      }
    }),
    "create contact for duplicate enrollment"
  );

  unwrap(
    await req("/sequence-enrollments/enroll", {
      method: "POST",
      token,
      body: {
        campaignId: activeCampaign.id,
        contactId: contact.id,
        sendingIdentityId: identity.id,
        allowedSendDays: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"],
        sendWindowLocalStart: "09:00",
        sendWindowLocalEnd: "17:00",
        recipientTimezone: "America/New_York"
      }
    }),
    "first enrollment"
  );

  const duplicate = await req("/sequence-enrollments/enroll", {
    method: "POST",
    token,
    body: {
      campaignId: activeCampaign.id,
      contactId: contact.id,
      sendingIdentityId: identity.id,
      allowedSendDays: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"],
      sendWindowLocalStart: "09:00",
      sendWindowLocalEnd: "17:00",
      recipientTimezone: "America/New_York"
    }
  });

  if (duplicate.ok) {
    const payload = duplicate.json?.data ?? duplicate.json;
    const blocked = Boolean(payload?.blocked) || JSON.stringify(payload).toLowerCase().includes("duplicate");
    assert(blocked, `Expected duplicate enrollment to be blocked, got: ${JSON.stringify(duplicate.json)}`);
  } else {
    assert(duplicate.status >= 400, `Expected duplicate enrollment rejection status, got ${duplicate.status}`);
  }

  console.log("duplicate enrollment risk-path check passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

