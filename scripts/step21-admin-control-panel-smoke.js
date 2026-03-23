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
      email: OPERATOR_EMAIL,
      password: OPERATOR_PASSWORD,
      principalType: "operator"
    }
  });
  const data = unwrap(response, "operator login");
  assert(typeof data?.accessToken === "string", "Missing operator accessToken");
  return data.accessToken;
}

function firstId(rows) {
  return Array.isArray(rows) && rows[0] && typeof rows[0].id === "string" ? rows[0].id : "";
}

async function main() {
  const token = await loginOperator();

  const playbooks = unwrap(await req("/playbooks", { token }), "list playbooks");
  const templates = unwrap(await req("/templates", { token }), "list templates");
  const presets = unwrap(await req("/sequence-presets", { token }), "list sequence presets");
  const identities = unwrap(await req("/sending-identities", { token }), "list identities");
  const clients = unwrap(await req("/clients", { token }), "list clients");
  const offers = unwrap(await req("/offers", { token }), "list offers");

  assert(Array.isArray(playbooks), "playbooks response is not an array");
  assert(Array.isArray(templates), "templates response is not an array");
  assert(Array.isArray(presets), "sequence presets response is not an array");
  assert(Array.isArray(identities), "sending identities response is not an array");
  assert(Array.isArray(clients) && clients.length > 0, "no clients available for step21 smoke");
  assert(Array.isArray(offers) && offers.length > 0, "no offers available for step21 smoke");

  const clientId = firstId(clients);
  const offerProfileId = firstId(offers);
  const playbookId = firstId(playbooks);
  const sequencePresetId = firstId(presets);
  assert(clientId, "missing clientId");
  assert(offerProfileId, "missing offerProfileId");
  assert(playbookId, "missing playbookId");
  assert(sequencePresetId, "missing sequencePresetId");

  const profiles = unwrap(await req(`/client-profiles/client/${clientId}`, { token }), "list client profiles");
  const versions = unwrap(await req(`/playbooks/${playbookId}/versions`, { token }), "list playbook versions");
  assert(Array.isArray(profiles) && profiles.length > 0, "no client profiles available");
  assert(Array.isArray(versions) && versions.length > 0, "no playbook versions available");

  const createOffer = unwrap(
    await req("/offers", {
      method: "POST",
      token,
      body: {
        clientId,
        playbookId,
        offerName: "Step21 smoke offer",
        offerType: "OUTCOME_BASED",
        targetOutcome: "Book qualified meetings",
        timeframe: "30 days",
        mechanism: "Signal-based outbound",
        differentiator: "Operational evidence",
        primaryCta: "Book a call",
        primaryValueProposition: "Pipeline lift",
        riskReversalTerms: "Cancel any time",
        pricingModelSummary: "Performance aligned"
      }
    }),
    "create offer"
  );
  assert(typeof createOffer?.id === "string", "created offer missing id");

  const review = unwrap(
    await req(`/offers/${createOffer.id}/readiness-reviews`, {
      method: "POST",
      token,
      body: {
        specificOutcomePresent: true,
        timeframePresent: true,
        mechanismPresent: true,
        differentiatorPresent: true,
        riskReversalPresent: true,
        ctaLowFriction: true,
        reviewNotes: "step21 smoke review"
      }
    }),
    "create readiness review"
  );
  assert(typeof review?.id === "string", "created review missing id");

  const approvedReview = unwrap(
    await req(`/offers/readiness-reviews/${review.id}/approve`, {
      method: "POST",
      token
    }),
    "approve readiness review"
  );
  assert(approvedReview?.reviewStatus === "APPROVED", "readiness review did not approve");

  const createCampaign = unwrap(
    await req("/campaigns", {
      method: "POST",
      token,
      body: {
        clientId,
        clientProfileId: firstId(profiles),
        playbookVersionId: firstId(versions),
        offerProfileId: createOffer.id,
        sequencePresetId,
        campaignName: "Step21 smoke campaign",
        icpSummary: "US mid-market B2B",
        handoffType: "CALL",
        personalizationMode: "MINIMAL"
      }
    }),
    "create campaign"
  );
  assert(typeof createCampaign?.id === "string", "created campaign missing id");

  const launchChecks = unwrap(
    await req(`/campaigns/${createCampaign.id}/launch-checks`, {
      method: "POST",
      token
    }),
    "run launch checks"
  );
  assert(Array.isArray(launchChecks?.checks), "launch checks payload missing checks array");

  const sendingIdentityId = firstId(identities);
  let identityTransitions = { activated: false, paused: false, failed: false };
  if (sendingIdentityId) {
    const activated = unwrap(
      await req(`/sending-identities/${sendingIdentityId}/activate`, { method: "POST", token }),
      "activate identity"
    );
    const paused = unwrap(
      await req(`/sending-identities/${sendingIdentityId}/pause`, { method: "POST", token }),
      "pause identity"
    );
    const failed = unwrap(
      await req(`/sending-identities/${sendingIdentityId}/fail`, { method: "POST", token }),
      "fail identity"
    );
    identityTransitions = {
      activated: activated?.status === "ACTIVE",
      paused: paused?.status === "PAUSED",
      failed: failed?.status === "FAILED"
    };
  }

  console.log("step21-admin-control-panel:ok", {
    playbooks: Array.isArray(playbooks) ? playbooks.length : 0,
    templates: Array.isArray(templates) ? templates.length : 0,
    presets: Array.isArray(presets) ? presets.length : 0,
    createdOfferId: createOffer.id,
    createdReviewId: review.id,
    createdCampaignId: createCampaign.id,
    launchChecksPassed: Boolean(launchChecks?.passed),
    identityTransitions
  });
}

main().catch((error) => {
  console.error("step21-admin-control-panel:failed", error);
  process.exitCode = 1;
});

