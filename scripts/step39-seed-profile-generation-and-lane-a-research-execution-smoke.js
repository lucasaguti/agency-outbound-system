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
  assert(Array.isArray(campaigns) && campaigns.length > 0, "no campaigns available for step39 smoke");
  const campaignId = firstId(campaigns);
  assert(campaignId, "campaign missing id");

  const campaign = unwrap(await req(`/campaigns/${encodeURIComponent(campaignId)}`, { token }), "campaign detail");
  const clientId = typeof campaign?.clientId === "string" ? campaign.clientId : "";
  assert(clientId, "campaign missing clientId");

  const seedProfile = unwrap(
    await req("/ingestion/research/seed-profiles", {
      method: "POST",
      token,
      body: {
        clientId,
        campaignId,
        sourceType: "MANUAL",
        sourceLabel: "step39_smoke_seed_profile",
        sourceRef: `step39-${Date.now()}`,
        usageRestrictionClass: "internal-smoke",
        autoLaunchResearch: false,
        seedPayload: {
          businessName: "Step39 Demo Co",
          websiteUrl: "https://example.com"
        },
        normalizedSeed: {
          businessName: "Step39 Demo Co",
          domain: "example.com"
        }
      }
    }),
    "create seed profile"
  );
  assert(typeof seedProfile?.id === "string", "seed profile missing id");

  const bulk = unwrap(
    await req("/ingestion/research/seed-profiles/bulk", {
      method: "POST",
      token,
      body: {
        items: [
          {
            clientId,
            campaignId,
            sourceType: "IMPORT",
            sourceLabel: "step39_bulk",
            sourceRef: `step39-bulk-${Date.now()}`,
            seedPayload: { domain: "example.org" }
          }
        ]
      }
    }),
    "bulk create seed profiles"
  );
  assert(typeof bulk?.createdCount === "number" && bulk.createdCount >= 1, "bulk create should return createdCount >= 1");

  const listSeedProfiles = unwrap(
    await req(`/ingestion/research/seed-profiles?clientId=${encodeURIComponent(clientId)}&limit=50`, { token }),
    "list seed profiles"
  );
  assert(Array.isArray(listSeedProfiles) && listSeedProfiles.length > 0, "seed profile list should not be empty");

  const seedProfileDetail = unwrap(
    await req(`/ingestion/research/seed-profiles/${encodeURIComponent(seedProfile.id)}`, { token }),
    "seed profile detail"
  );
  assert(seedProfileDetail?.id === seedProfile.id, "seed profile detail id mismatch");

  const seedRun = unwrap(
    await req(`/ingestion/research/seed-profiles/${encodeURIComponent(seedProfile.id)}/run`, {
      method: "POST",
      token,
      body: {
        rerunReason: "step39_smoke_seed_guided_run",
        rerunKind: "operator_forced_rerun",
        forceRerun: true,
        promptVersion: "step39-smoke",
        toolPolicyVersion: "step39-smoke"
      }
    }),
    "create seed-guided run from profile"
  );
  assert(typeof seedRun?.id === "string", "seed-guided run missing id");

  const discoveryRun = unwrap(
    await req("/ingestion/research/discovery-runs", {
      method: "POST",
      token,
      body: {
        clientId,
        campaignId,
        businessName: "Step39 Discovery Candidate",
        websiteUrl: "https://example.net",
        domain: "example.net",
        city: "New York",
        state: "NY",
        industryHint: "Software",
        rerunReason: "step39_smoke_discovery_run",
        rerunKind: "operator_forced_rerun",
        forceRerun: true,
        promptVersion: "step39-smoke",
        toolPolicyVersion: "step39-smoke"
      }
    }),
    "create discovery run"
  );
  assert(typeof discoveryRun?.id === "string", "discovery run missing id");

  const rerun = unwrap(
    await req(`/ingestion/research/runs/${encodeURIComponent(seedRun.id)}/rerun`, {
      method: "POST",
      token,
      body: {
        rerunReason: "step39_smoke_rerun",
        rerunKind: "operator_forced_rerun",
        forceRerun: true
      }
    }),
    "rerun seed-guided run"
  );
  assert(typeof rerun?.id === "string", "rerun response missing id");

  const listRuns = unwrap(
    await req(`/ingestion/research/runs?clientId=${encodeURIComponent(clientId)}&limit=100`, { token }),
    "list research runs"
  );
  assert(Array.isArray(listRuns) && listRuns.length > 0, "research runs list should not be empty");

  const runDetail = unwrap(
    await req(`/ingestion/research/runs/${encodeURIComponent(seedRun.id)}`, { token }),
    "research run detail"
  );
  assert(runDetail?.id === seedRun.id, "run detail id mismatch");

  const runEvidence = unwrap(
    await req(`/ingestion/research/runs/${encodeURIComponent(seedRun.id)}/evidence`, { token }),
    "research run evidence"
  );
  assert(runEvidence && typeof runEvidence === "object", "run evidence should be an object");

  const runHypotheses = unwrap(
    await req(`/ingestion/research/runs/${encodeURIComponent(seedRun.id)}/hypotheses`, { token }),
    "research run hypotheses"
  );
  assert(runHypotheses && typeof runHypotheses === "object", "run hypotheses should be an object");

  const runGeography = unwrap(
    await req(`/ingestion/research/runs/${encodeURIComponent(seedRun.id)}/geography`, { token }),
    "research run geography"
  );
  assert(runGeography && typeof runGeography === "object", "run geography should be an object");

  console.log("step39-seed-profile-generation-and-lane-a-research-execution:ok", {
    clientId,
    campaignId,
    seedProfileId: seedProfile.id,
    seedRunId: seedRun.id,
    discoveryRunId: discoveryRun.id,
    rerunId: rerun.id,
    totalRuns: listRuns.length,
    totalProfiles: listSeedProfiles.length
  });
}

main().catch((error) => {
  console.error("step39-seed-profile-generation-and-lane-a-research-execution:failed", error);
  process.exitCode = 1;
});

