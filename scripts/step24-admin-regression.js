/* eslint-disable no-console */

const API_BASE = process.env.API_BASE ?? "http://localhost:4000/api";
const OPERATOR_EMAIL = process.env.OPERATOR_EMAIL ?? "admin@agencyos.local";
const OPERATOR_PASSWORD = process.env.OPERATOR_PASSWORD ?? "OperatorPass123!";

function assert(condition, message) {
  if (!condition) throw new Error(message);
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

  return { ok: response.ok, status: response.status, json, requestId: response.headers.get("x-request-id") ?? null };
}

function unwrap(res, label) {
  if (!res.ok) {
    throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.json)}`);
  }
  return res.json?.data;
}

function firstId(rows) {
  return Array.isArray(rows) && rows[0] && typeof rows[0].id === "string" ? rows[0].id : "";
}

async function loginOperator() {
  const response = await req("/auth/login", {
    method: "POST",
    body: { email: OPERATOR_EMAIL, password: OPERATOR_PASSWORD, principalType: "operator" }
  });
  const data = unwrap(response, "operator login");
  assert(typeof data?.accessToken === "string", "Missing operator accessToken");
  assert(typeof response.requestId === "string", "Missing login requestId");
  return { token: data.accessToken, requestId: response.requestId };
}

async function timeline(token, entityType, entityId) {
  const response = await req(
    `/event-ledger/timeline?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}&limit=20`,
    { token }
  );
  const rows = unwrap(response, `timeline ${entityType}:${entityId}`);
  assert(Array.isArray(rows), "Timeline rows should be array");
  return { rows, requestId: response.requestId };
}

async function main() {
  const auth = await loginOperator();
  const token = auth.token;

  const playbooksRes = await req("/playbooks", { token });
  const templatesRes = await req("/templates", { token });
  const presetsRes = await req("/sequence-presets", { token });
  const identitiesRes = await req("/sending-identities", { token });
  const clientsRes = await req("/clients", { token });

  const playbooks = unwrap(playbooksRes, "list playbooks");
  const templates = unwrap(templatesRes, "list templates");
  const presets = unwrap(presetsRes, "list sequence presets");
  const identities = unwrap(identitiesRes, "list identities");
  const clients = unwrap(clientsRes, "list clients");

  assert(Array.isArray(playbooks), "playbooks should be array");
  assert(Array.isArray(templates), "templates should be array");
  assert(Array.isArray(presets), "presets should be array");
  assert(Array.isArray(identities), "identities should be array");
  assert(Array.isArray(clients) && clients.length > 0, "clients should be non-empty");

  const clientId = firstId(clients);
  const playbookId = firstId(playbooks);
  const sequencePresetId = firstId(presets);
  assert(clientId && playbookId && sequencePresetId, "Missing base dependencies for admin regression");

  const profiles = unwrap(await req(`/client-profiles/client/${clientId}`, { token }), "client profiles");
  const versions = unwrap(await req(`/playbooks/${playbookId}/versions`, { token }), "playbook versions");
  assert(Array.isArray(profiles) && profiles.length > 0, "client profiles should be non-empty");
  assert(Array.isArray(versions) && versions.length > 0, "playbook versions should be non-empty");

  const createOfferRes = await req("/offers", {
    method: "POST",
    token,
    body: {
      clientId,
      playbookId,
      offerName: `Step24 admin offer ${Date.now()}`,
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
  });
  const createdOffer = unwrap(createOfferRes, "create offer");
  assert(typeof createdOffer?.id === "string", "created offer missing id");

  const reviewRes = await req(`/offers/${createdOffer.id}/readiness-reviews`, {
    method: "POST",
    token,
    body: {
      specificOutcomePresent: true,
      timeframePresent: true,
      mechanismPresent: true,
      differentiatorPresent: true,
      riskReversalPresent: true,
      ctaLowFriction: true,
      reviewNotes: "step24 admin regression review"
    }
  });
  const review = unwrap(reviewRes, "create readiness review");
  assert(typeof review?.id === "string", "created review missing id");

  const approveReviewRes = await req(`/offers/readiness-reviews/${review.id}/approve`, {
    method: "POST",
    token
  });
  const approvedReview = unwrap(approveReviewRes, "approve readiness review");
  assert(approvedReview?.reviewStatus === "APPROVED", "review did not reach APPROVED");

  const createCampaignRes = await req("/campaigns", {
    method: "POST",
    token,
    body: {
      clientId,
      clientProfileId: firstId(profiles),
      playbookVersionId: firstId(versions),
      offerProfileId: createdOffer.id,
      sequencePresetId,
      campaignName: `Step24 admin campaign ${Date.now()}`,
      icpSummary: "US mid-market B2B",
      handoffType: "CALL",
      personalizationMode: "MINIMAL"
    }
  });
  const createdCampaign = unwrap(createCampaignRes, "create campaign");
  assert(typeof createdCampaign?.id === "string", "created campaign missing id");

  const launchChecksRes = await req(`/campaigns/${createdCampaign.id}/launch-checks`, {
    method: "POST",
    token
  });
  const launchChecks = unwrap(launchChecksRes, "launch checks");
  assert(Array.isArray(launchChecks?.checks), "launch checks missing checks array");

  const campaignDetailRes = await req(`/campaigns/${createdCampaign.id}`, { token });
  const campaignDetail = unwrap(campaignDetailRes, "campaign detail");
  assert(campaignDetail?.id === createdCampaign.id, "campaign detail mismatch");

  const offerTimeline = await timeline(token, "offer", createdOffer.id);
  const campaignTimeline = await timeline(token, "campaign", createdCampaign.id);

  assert(
    offerTimeline.rows.some((row) => typeof row.eventType === "string" && row.eventType.includes("offer_")),
    "offer timeline missing offer events"
  );
  assert(
    campaignTimeline.rows.some((row) => typeof row.eventType === "string" && row.eventType.includes("campaign_")),
    "campaign timeline missing campaign events"
  );

  console.log("step24-admin-regression:ok", {
    loginRequestId: auth.requestId,
    requestIds: {
      createOffer: createOfferRes.requestId,
      review: reviewRes.requestId,
      approveReview: approveReviewRes.requestId,
      createCampaign: createCampaignRes.requestId,
      launchChecks: launchChecksRes.requestId,
      campaignDetail: campaignDetailRes.requestId,
      offerTimeline: offerTimeline.requestId,
      campaignTimeline: campaignTimeline.requestId
    },
    evidence: {
      offerId: createdOffer.id,
      reviewId: review.id,
      campaignId: createdCampaign.id,
      launchChecksPassed: Boolean(launchChecks?.passed),
      sendingIdentityCount: identities.length
    }
  });
}

main().catch((error) => {
  console.error("step24-admin-regression:failed", error);
  process.exitCode = 1;
});

