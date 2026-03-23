/* eslint-disable no-console */

const API_BASE = process.env.API_BASE ?? "http://localhost:4000/api";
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

  return { ok: response.ok, status: response.status, json };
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
  assert(typeof data?.accessToken === "string", "Missing accessToken for client login");
  return {
    accessToken: data.accessToken,
    clientId: typeof data?.principal?.clientId === "string" ? data.principal.clientId : undefined
  };
}

async function main() {
  const auth = await loginClient();
  const token = auth.accessToken;

  const reports = unwrap(await req("/reports?limit=20", { token }), "list reports");
  assert(Array.isArray(reports), "Reports payload must be an array");

  const firstReport = reports[0] ?? null;
  let reportDetail = null;
  let exportResult = null;
  if (firstReport && typeof firstReport.id === "string") {
    reportDetail = unwrap(await req(`/reports/${firstReport.id}`, { token }), "get report detail");
    exportResult = unwrap(await req(`/reports/${firstReport.id}/export.csv`, { token }), "export csv");
    assert(typeof exportResult?.filename === "string", "CSV export missing filename");
    assert(typeof exportResult?.content === "string", "CSV export missing content");
  }

  const inferredClientId =
    auth.clientId ||
    (firstReport && typeof firstReport.clientId === "string" ? firstReport.clientId : undefined);

  assert(typeof inferredClientId === "string", "Unable to determine clientId for client overview route");

  const overview = unwrap(
    await req(`/reports/client/${encodeURIComponent(inferredClientId)}/overview`, { token }),
    "client overview"
  );
  const campaigns = Array.isArray(overview?.activeCampaigns) ? overview.activeCampaigns : [];
  let handoffRows = [];
  if (campaigns[0] && typeof campaigns[0].id === "string") {
    handoffRows = unwrap(await req(`/reports/campaign/${campaigns[0].id}/handoffs?limit=50`, { token }), "campaign handoffs");
    assert(Array.isArray(handoffRows), "Handoff rows should be an array");
  }

  const blockedCrossTenant = await req("/reports?clientId=some-other-client", { token });
  const crossTenantBlocked = blockedCrossTenant.status === 403;

  console.log("step22-client-control-panel:ok", {
    reportCount: reports.length,
    reportDetailId: reportDetail?.id ?? null,
    exportedFilename: exportResult?.filename ?? null,
    campaignCount: campaigns.length,
    sampledHandoffCount: Array.isArray(handoffRows) ? handoffRows.length : 0,
    crossTenantBlocked
  });
}

main().catch((error) => {
  console.error("step22-client-control-panel:failed", error);
  process.exitCode = 1;
});

