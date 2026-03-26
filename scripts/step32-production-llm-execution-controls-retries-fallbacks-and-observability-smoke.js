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
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers ?? {})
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

function firstId(rows) {
  return Array.isArray(rows) && rows[0] && typeof rows[0].id === "string" ? rows[0].id : "";
}

function hasCheck(preflight, key) {
  return Array.isArray(preflight?.checks) && preflight.checks.some((item) => item?.checkKey === key);
}

async function main() {
  const token = await loginOperator();

  const preflight = unwrap(await req("/system/preflight/run", { method: "POST", token, body: {} }), "run preflight");
  assert(hasCheck(preflight, "llm_provider_readiness"), "missing llm_provider_readiness check");
  assert(hasCheck(preflight, "llm_execution_subsystem"), "missing llm_execution_subsystem check");

  const health = unwrap(await req("/system/health", { token }), "health snapshot");
  assert(health && typeof health === "object", "health snapshot missing");
  assert(health.llmExecution && typeof health.llmExecution === "object", "health snapshot missing llmExecution");
  assert(typeof health.llmExecution.circuitState === "string", "llmExecution missing circuitState");

  const campaigns = unwrap(await req("/campaigns", { token }), "list campaigns");
  assert(Array.isArray(campaigns) && campaigns.length > 0, "no campaigns available for step32 smoke");
  const campaignId = firstId(campaigns);
  assert(campaignId, "campaign missing id");

  const campaign = unwrap(await req(`/campaigns/${encodeURIComponent(campaignId)}`, { token }), "campaign detail");
  const clientId = typeof campaign?.clientId === "string" ? campaign.clientId : "";
  assert(clientId, "campaign missing clientId");

  const accounts = unwrap(await req(`/accounts?clientId=${encodeURIComponent(clientId)}&limit=10`, { token }), "list accounts");
  assert(Array.isArray(accounts) && accounts.length > 0, "no canonical accounts available for step32 smoke");
  const accountId = firstId(accounts);
  assert(accountId, "account missing id");

  const discoveryRun = unwrap(
    await req("/contact-discovery/runs", {
      method: "POST",
      token,
      body: {
        clientId,
        campaignId,
        accountIds: [accountId],
        limitPerAccount: 3,
        dryRun: false,
        enrichmentSource: "mock_contact_enrichment",
        emailVerificationSource: "mock_email_verification"
      }
    }),
    "create contact discovery run"
  );
  assert(typeof discoveryRun?.id === "string", "contact discovery run missing id");

  const candidates = unwrap(
    await req(`/contact-discovery/runs/${encodeURIComponent(discoveryRun.id)}/candidates?limit=200`, { token }),
    "list contact discovery candidates"
  );
  assert(Array.isArray(candidates) && candidates.length > 0, "no contact candidates for step32 smoke");

  const target =
    candidates.find((row) => row.buyerRoleClassification === "unknown") ??
    candidates.find((row) => typeof row.id === "string") ??
    null;
  assert(target && typeof target.id === "string", "unable to select contact candidate for llm assist step32 smoke");

  const firstRun = unwrap(
    await req(`/ingestion-llm-assist/contact-candidates/${encodeURIComponent(target.id)}/run`, {
      method: "POST",
      token,
      body: { dryRun: false }
    }),
    "first run contact llm assist"
  );
  assert(typeof firstRun?.executionId === "string", "first run missing executionId");

  const secondRun = unwrap(
    await req(`/ingestion-llm-assist/contact-candidates/${encodeURIComponent(target.id)}/run`, {
      method: "POST",
      token,
      body: { dryRun: false }
    }),
    "second run contact llm assist"
  );
  assert(typeof secondRun?.executionId === "string", "second run missing executionId");
  assert(secondRun.executionId === firstRun.executionId, "duplicate trigger should reuse active executionId");

  const execution = unwrap(
    await req(`/ingestion-llm-assist/executions/${encodeURIComponent(firstRun.executionId)}`, { token }),
    "get execution"
  );
  assert(execution && typeof execution === "object", "execution payload missing");
  assert(typeof execution.status === "string", "execution status missing");

  const coverage = {
    duplicateIdempotency: "passed",
    retryTimeout: "blocked_without_fault_injection",
    retry429: "blocked_without_fault_injection",
    schemaFailureTerminal: "blocked_without_fault_injection",
    degradedRoutingCircuitOpen:
      firstRun.circuitOpen === true || secondRun.circuitOpen === true ? "passed" : "blocked_circuit_not_open"
  };

  console.log("step32-production-llm-execution-controls-retries-fallbacks-and-observability:ok", {
    candidateId: target.id,
    executionId: firstRun.executionId,
    executionStatus: execution.status,
    llmExecutionHealth: {
      status: health.llmExecution.status,
      circuitState: health.llmExecution.circuitState,
      queueDepth: health.llmExecution.queueDepth,
      retryableBacklog: health.llmExecution.retryableBacklog
    },
    coverage
  });
}

main().catch((error) => {
  console.error("step32-production-llm-execution-controls-retries-fallbacks-and-observability:failed", error);
  process.exitCode = 1;
});

