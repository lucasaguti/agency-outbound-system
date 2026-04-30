/* eslint-disable no-console */

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:4000";
const OPERATOR_EMAIL = process.env.STEP42_OPERATOR_EMAIL ?? "operator@agency.test";
const OPERATOR_PASSWORD = process.env.STEP42_OPERATOR_PASSWORD ?? "Password123!";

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

async function login() {
  const auth = unwrap(
    await req("/auth/login", {
      method: "POST",
      body: { principalType: "operator", email: OPERATOR_EMAIL, password: OPERATOR_PASSWORD }
    }),
    "login"
  );
  return auth?.accessToken ?? auth?.token;
}

async function main() {
  const token = await login();
  const runs = unwrap(await req("/ingestion/research/runs?limit=1", { token }), "list runs");
  const run = Array.isArray(runs) ? runs[0] : null;
  if (!run?.id) throw new Error("no run found");
  const evidence = unwrap(await req(`/ingestion/research/runs/${encodeURIComponent(run.id)}/evidence`, { token }), "run evidence");
  console.log("step42-prompt-contract-smoke:ok", {
    runId: run.id,
    promptVersion: evidence?.promptVersion ?? null,
    outputSchemaVersion: evidence?.outputSchemaVersion ?? null,
    contractValidationStatus: evidence?.contractValidationStatus ?? null
  });
}

main().catch((error) => {
  console.error("step42-prompt-contract-smoke:fail", { message: error?.message ?? String(error) });
  process.exitCode = 1;
});

