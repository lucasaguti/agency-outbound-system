/* eslint-disable no-console */

const API_BASE = process.env.API_BASE ?? "http://localhost:4000/api";
const CLIENT_EMAIL = process.env.CLIENT_EMAIL ?? "manager@acme.test";
const CLIENT_PASSWORD = process.env.CLIENT_PASSWORD ?? "Client123!";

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

async function loginClient() {
  const response = await req("/auth/login", {
    method: "POST",
    body: {
      email: CLIENT_EMAIL,
      password: CLIENT_PASSWORD,
      principalType: "client"
    }
  });
  const data = unwrap(response, "client login");
  assert(typeof data?.accessToken === "string", "Missing client accessToken");
  assert(typeof response.requestId === "string", "Missing login requestId");
  return {
    token: data.accessToken,
    clientId: typeof data?.principal?.clientId === "string" ? data.principal.clientId : undefined,
    requestId: response.requestId
  };
}

async function main() {
  const auth = await loginClient();
  const token = auth.token;

  const reportsRes = await req("/reports?limit=20", { token });
  const reports = unwrap(reportsRes, "list reports");
  assert(Array.isArray(reports), "Reports payload must be array");

  const firstReport = reports[0] ?? null;
  let reportDetail = null;
  let exportResult = null;
  let reportDetailRequestId = null;
  let exportRequestId = null;
  let exportPendingState = false;

  if (firstReport && typeof firstReport.id === "string") {
    const detailRes = await req(`/reports/${firstReport.id}`, { token });
    reportDetail = unwrap(detailRes, "get report detail");
    reportDetailRequestId = detailRes.requestId;

    const exportRes = await req(`/reports/${firstReport.id}/export.csv`, { token });
    exportRequestId = exportRes.requestId;
    if (exportRes.ok) {
      exportResult = unwrap(exportRes, "export csv");
      exportPendingState = typeof exportResult?.content !== "string" || exportResult.content.length === 0;
    } else {
      exportPendingState = true;
    }
  }

  const inferredClientId =
    auth.clientId || (firstReport && typeof firstReport.clientId === "string" ? firstReport.clientId : undefined);
  assert(typeof inferredClientId === "string", "Unable to determine clientId for overview route");

  const overviewRes = await req(`/reports/client/${encodeURIComponent(inferredClientId)}/overview`, { token });
  const overview = unwrap(overviewRes, "client overview");
  const campaigns = Array.isArray(overview?.activeCampaigns) ? overview.activeCampaigns : [];

  let handoffRows = [];
  let handoffRequestId = null;
  if (campaigns[0] && typeof campaigns[0].id === "string") {
    const handoffRes = await req(`/reports/campaign/${campaigns[0].id}/handoffs?limit=50`, { token });
    handoffRows = unwrap(handoffRes, "campaign handoffs");
    handoffRequestId = handoffRes.requestId;
    assert(Array.isArray(handoffRows), "Handoff rows should be array");
  }

  const crossTenantRes = await req("/reports?clientId=some-other-client", { token });
  const crossTenantBlocked = crossTenantRes.status === 403;
  assert(crossTenantBlocked, "Expected cross-tenant report query to be blocked");

  assert(typeof reportsRes.requestId === "string", "Missing requestId for reports list");
  assert(typeof overviewRes.requestId === "string", "Missing requestId for client overview");

  console.log("step24-client-regression:ok", {
    loginRequestId: auth.requestId,
    requestIds: {
      reports: reportsRes.requestId,
      reportDetail: reportDetailRequestId,
      export: exportRequestId,
      overview: overviewRes.requestId,
      handoffs: handoffRequestId,
      crossTenant: crossTenantRes.requestId
    },
    evidence: {
      reportCount: reports.length,
      reportDetailId: reportDetail?.id ?? null,
      exportedFilename: exportResult?.filename ?? null,
      exportPendingState,
      campaignCount: campaigns.length,
      sampledHandoffCount: Array.isArray(handoffRows) ? handoffRows.length : 0,
      crossTenantBlocked
    }
  });
}

main().catch((error) => {
  console.error("step24-client-regression:failed", error);
  process.exitCode = 1;
});

