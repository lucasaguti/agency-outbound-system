/* eslint-disable no-console */
const { API_BASE, OPERATOR_EMAIL, OPERATOR_PASSWORD } = require("./constants");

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

  return { ok: response.ok, status: response.status, json };
}

function unwrap(res, label) {
  if (!res.ok) {
    throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.json)}`);
  }
  return res.json?.data ?? res.json;
}

async function loginOperator() {
  const login = unwrap(
    await req("/auth/login", {
      method: "POST",
      body: { email: OPERATOR_EMAIL, password: OPERATOR_PASSWORD, principalType: "operator" }
    }),
    "operator login"
  );
  return login.accessToken;
}

async function waitFor(check, label, timeoutMs = 30000, intervalMs = 1000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const result = await check();
    if (result) return result;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function lookupById(pathPrefix, id, token, label) {
  return unwrap(await req(`${pathPrefix}/${id}`, { token }), label ?? `lookup ${pathPrefix}/${id}`);
}

module.exports = {
  req,
  unwrap,
  loginOperator,
  waitFor,
  assert,
  lookupById
};

