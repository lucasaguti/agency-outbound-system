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

  return {
    ok: response.ok,
    status: response.status,
    json
  };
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

function startOfIsoWeek(date = new Date()) {
  const d = new Date(date);
  const day = d.getUTCDay();
  const diff = (day + 6) % 7;
  d.setUTCDate(d.getUTCDate() - diff);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

async function main() {
  const token = await loginOperator();

  const campaigns = unwrap(await req("/campaigns", { token }), "list campaigns");
  assert(Array.isArray(campaigns) && campaigns.length > 0, "no campaigns available for step34 smoke");
  const campaign = campaigns.find((row) => typeof row?.clientId === "string") ?? campaigns[0];
  const clientId = campaign?.clientId;
  assert(typeof clientId === "string" && clientId.length > 0, "selected campaign missing clientId");

  const anchorDate = startOfIsoWeek();
  const report = unwrap(
    await req("/reports/generate", {
      method: "POST",
      token,
      body: {
        clientId,
        scope: "CLIENT",
        anchorDate,
        timezone: "UTC"
      }
    }),
    "generate weekly report"
  );

  assert(typeof report?.id === "string", "weekly report response missing id");

  const fetched = unwrap(await req(`/reports/${encodeURIComponent(report.id)}`, { token }), "fetch generated report");
  assert(fetched?.id === report.id, "generated report id mismatch");

  const timeline = unwrap(
    await req(`/event-ledger/timeline?entityType=weekly_report&entityId=${encodeURIComponent(report.id)}&limit=100`, { token }),
    "weekly report timeline"
  );
  assert(Array.isArray(timeline) && timeline.length > 0, "weekly report timeline missing");

  const hasGeneratedEvent = timeline.some((entry) => entry?.eventType === "reports.weekly_report_generated");
  assert(hasGeneratedEvent, "weekly report generated evidence missing");

  const health = unwrap(await req("/system/health", { token }), "system health");
  const weeklyReports = health?.weeklyReports;
  assert(weeklyReports && typeof weeklyReports === "object", "system health missing weeklyReports snapshot");
  assert(typeof weeklyReports.queueDepth === "number", "weeklyReports.queueDepth missing");
  assert(typeof weeklyReports.staleWindowDetected === "boolean", "weeklyReports.staleWindowDetected missing");

  console.log("step34-weekly-report-async-smoke:ok", {
    reportId: report.id,
    clientId,
    queueDepth: weeklyReports.queueDepth,
    staleWindowDetected: weeklyReports.staleWindowDetected,
    lastScheduledSuccessAt: weeklyReports.lastScheduledSuccessAt ?? null
  });
}

main().catch((error) => {
  console.error("step34-weekly-report-async-smoke:failed", error);
  process.exitCode = 1;
});

