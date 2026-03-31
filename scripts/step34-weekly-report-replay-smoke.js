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

async function main() {
  const token = await loginOperator();
  const campaigns = unwrap(await req("/campaigns", { token }), "list campaigns");
  assert(Array.isArray(campaigns) && campaigns.length > 0, "no campaigns available for step34 replay smoke");
  const campaign = campaigns.find((row) => typeof row?.clientId === "string") ?? campaigns[0];
  const clientId = campaign?.clientId;
  assert(typeof clientId === "string" && clientId.length > 0, "selected campaign missing clientId");

  const now = new Date();
  now.setUTCDate(now.getUTCDate() - 7);
  now.setUTCHours(0, 0, 0, 0);

  const first = unwrap(
    await req("/reports/generate", {
      method: "POST",
      token,
      body: {
        clientId,
        scope: "CLIENT",
        anchorDate: now.toISOString(),
        timezone: "UTC"
      }
    }),
    "first weekly report generation"
  );

  const second = unwrap(
    await req("/reports/generate", {
      method: "POST",
      token,
      body: {
        clientId,
        scope: "CLIENT",
        anchorDate: now.toISOString(),
        timezone: "UTC"
      }
    }),
    "second weekly report generation"
  );

  assert(first?.id && second?.id, "weekly report id missing");
  assert(first.id === second.id, "duplicate generation should resolve to existing report");

  console.log("step34-weekly-report-replay-smoke:ok", {
    clientId,
    reportId: first.id
  });
}

main().catch((error) => {
  console.error("step34-weekly-report-replay-smoke:failed", error);
  process.exitCode = 1;
});

