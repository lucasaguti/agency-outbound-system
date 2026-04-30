/* eslint-disable no-console */

const API_BASE = process.env.API_BASE ?? "http://localhost:4000/api";
const OPERATOR_EMAIL = process.env.OPERATOR_EMAIL ?? "admin@agencyos.local";
const OPERATOR_PASSWORD = process.env.OPERATOR_PASSWORD ?? "OperatorPass123!";
const CLIENT_EMAIL = process.env.CLIENT_EMAIL ?? "manager@acme.test";
const CLIENT_PASSWORD = process.env.CLIENT_PASSWORD ?? "Client123!";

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
    requestId: response.headers.get("x-request-id") ?? null,
    json
  };
}

function unwrap(res, label) {
  if (!res.ok) {
    throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.json)}`);
  }
  return res.json?.data;
}

async function login(principalType, email, password) {
  const response = await req("/auth/login", {
    method: "POST",
    body: { principalType, email, password }
  });
  const data = unwrap(response, `${principalType} login`);
  assert(typeof data?.accessToken === "string", `${principalType} login missing accessToken`);
  return data.accessToken;
}

async function main() {
  const operatorToken = await login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD);
  const clientToken = await login("client", CLIENT_EMAIL, CLIENT_PASSWORD);

  const health = await req("/health", { token: operatorToken });
  const healthData = unwrap(health, "health");
  assert(typeof health.requestId === "string", "health response missing x-request-id");
  assert(healthData && typeof healthData === "object", "health payload missing");
  assert(healthData.summary && typeof healthData.summary === "object", "health summary missing");
  for (const key of ["dependencies", "runtime", "queues", "operational"]) {
    assert(typeof healthData.summary?.[key] === "string", `health summary missing ${key}`);
  }

  const queue = unwrap(await req("/threads/queue", { token: operatorToken }), "threads queue");
  assert(Array.isArray(queue) && queue.length > 0, "Expected at least one thread for operator flow");
  const threadId = queue[0]?.threadId;
  assert(typeof threadId === "string", "Missing threadId in queue");

  const takeover = await req(`/threads/${threadId}/takeover`, { method: "POST", token: operatorToken });
  const takeoverData = unwrap(takeover, "thread takeover");
  assert(typeof takeover.requestId === "string", "Operator takeover missing x-request-id evidence");
  assert(takeoverData?.threadId === threadId, "Takeover returned wrong threadId");

  const campaigns = unwrap(await req("/campaigns", { token: operatorToken }), "campaign list");
  assert(Array.isArray(campaigns) && campaigns.length > 0, "Expected campaigns for admin flow");
  const campaignId = campaigns[0]?.id;
  assert(typeof campaignId === "string", "Missing campaignId");

  const launchChecks = await req(`/campaigns/${campaignId}/launch-checks`, {
    method: "POST",
    token: operatorToken
  });
  const launchChecksData = unwrap(launchChecks, "launch checks");
  assert(typeof launchChecks.requestId === "string", "Launch checks missing x-request-id evidence");
  assert(Array.isArray(launchChecksData?.checks), "Launch checks missing checks array");

  const timeline = unwrap(
    await req(`/event-ledger/timeline?entityType=campaign&entityId=${encodeURIComponent(campaignId)}&limit=10`, {
      token: operatorToken
    }),
    "campaign timeline"
  );
  assert(Array.isArray(timeline), "Timeline must return array");

  const reports = unwrap(await req("/reports?limit=5", { token: clientToken }), "client reports");
  assert(Array.isArray(reports), "Client reports must be array");
  const reportId = typeof reports[0]?.id === "string" ? reports[0].id : null;

  let exportPendingObserved = false;
  let exportedFilename = null;
  if (reportId) {
    const exportRes = await req(`/reports/${reportId}/export.csv`, { token: clientToken });
    if (exportRes.ok) {
      const exportData = unwrap(exportRes, "report export");
      assert(typeof exportRes.requestId === "string", "Report export missing x-request-id evidence");
      exportedFilename = exportData?.filename ?? null;
      exportPendingObserved = !exportData?.content;
    } else {
      exportPendingObserved = true;
    }
  } else {
    exportPendingObserved = true;
  }

  const degradedSimulation = await req("/event-ledger/timeline", { token: operatorToken });
  assert(degradedSimulation.status >= 400, "Expected degraded/simulated failure path for missing timeline filters");

  console.log("step23-web-console-observability:ok", {
    healthStatus: healthData?.status ?? "unknown",
    healthSummary: healthData?.summary ?? null,
    healthRequestId: health.requestId,
    operatorRequestId: takeover.requestId,
    adminRequestId: launchChecks.requestId,
    campaignTimelineCount: timeline.length,
    clientExportPendingObserved: exportPendingObserved,
    exportedFilename,
    degradedSimulationStatus: degradedSimulation.status
  });
}

main().catch((error) => {
  console.error("step23-web-console-observability:failed", error);
  process.exitCode = 1;
});

