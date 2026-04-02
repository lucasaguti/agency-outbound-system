/* eslint-disable no-console */

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:4000";
const OPERATOR_EMAIL = process.env.STEP51_OPERATOR_EMAIL ?? "operator@agency.test";
const OPERATOR_PASSWORD = process.env.STEP51_OPERATOR_PASSWORD ?? "Password123!";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function req(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "content-type": "application/json",
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const text = await response.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
  }
  return { ok: response.ok, status: response.status, json };
}

function unwrap(res, label) {
  if (!res.ok) throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.json)}`);
  return res.json?.data ?? res.json;
}

async function loginOperator() {
  const auth = unwrap(
    await req("/auth/login", {
      method: "POST",
      body: { principalType: "operator", email: OPERATOR_EMAIL, password: OPERATOR_PASSWORD }
    }),
    "operator login"
  );
  return auth?.accessToken ?? auth?.token;
}

async function main() {
  const token = await loginOperator();

  const campaigns = unwrap(await req("/campaigns", { token }), "list campaigns");
  assert(Array.isArray(campaigns) && campaigns.length > 0, "no campaigns available for economics smoke");
  const campaign = campaigns.find((row) => typeof row?.id === "string") ?? null;
  assert(campaign?.id, "campaign id missing");
  const campaignId = campaign.id;

  const dryRun = unwrap(
    await req("/campaign-economics/snapshot", {
      method: "POST",
      token,
      body: {
        action: "generate_snapshot",
        payload: {
          campaignId,
          dryRun: true
        }
      }
    }),
    "generate economics snapshot dry-run"
  );
  assert(dryRun?.campaignId === campaignId, "dry-run snapshot campaign mismatch");
  assert(dryRun?.dryRun === true, "dry-run response should be marked dryRun=true");

  const persisted = unwrap(
    await req("/campaign-economics/snapshot", {
      method: "POST",
      token,
      body: {
        action: "generate_snapshot",
        payload: {
          campaignId,
          dryRun: false
        }
      }
    }),
    "generate economics snapshot persisted"
  );
  const snapshotId = persisted?.id;
  assert(typeof snapshotId === "string" && snapshotId.length > 0, "persisted snapshot id missing");

  const listed = unwrap(
    await req(`/campaign-economics/campaign/${encodeURIComponent(campaignId)}?limit=25`, { token }),
    "list economics snapshots by campaign"
  );
  assert(Array.isArray(listed), "economics list must return an array");
  assert(listed.some((row) => row?.id === snapshotId), "persisted snapshot not found in economics list");

  const detail = unwrap(await req(`/campaign-economics/${encodeURIComponent(snapshotId)}`, { token }), "get economics snapshot detail");
  assert(detail?.id === snapshotId, "economics detail id mismatch");

  const anonymousAttempt = await req("/campaign-economics/snapshot", {
    method: "POST",
    body: {
      action: "generate_snapshot",
      payload: {
        campaignId,
        dryRun: true
      }
    }
  });
  assert(anonymousAttempt.status === 401 || anonymousAttempt.status === 403, "anonymous generation should be denied");

  console.log("step51-campaign-economics-read-first-surface-smoke:ok", {
    campaignId,
    snapshotId,
    listCount: listed.length,
    anonymousStatus: anonymousAttempt.status
  });
}

main().catch((error) => {
  console.error("step51-campaign-economics-read-first-surface-smoke:fail", {
    message: error?.message ?? String(error)
  });
  process.exitCode = 1;
});

