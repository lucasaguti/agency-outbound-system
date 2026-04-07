/* eslint-disable no-console */

function buildHeaders(input = {}) {
  return {
    "Content-Type": "application/json",
    ...(input.token ? { Authorization: `Bearer ${input.token}` } : {}),
    ...(input.headers ?? {})
  };
}

async function request(apiBase, pathname, options = {}) {
  const response = await fetch(`${apiBase}${pathname}`, {
    method: options.method ?? "GET",
    headers: buildHeaders(options),
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  return {
    ok: response.ok,
    status: response.status,
    requestId: response.headers.get("x-request-id") ?? null,
    text,
    json
  };
}

function unwrapOrThrow(response, label) {
  if (!response.ok) {
    throw new Error(`${label} failed (${response.status}): ${response.text || JSON.stringify(response.json)}`);
  }
  return response.json?.data ?? response.json;
}

async function login(apiBase, principalType, email, password) {
  const res = await request(apiBase, "/auth/login", {
    method: "POST",
    body: { principalType, email, password }
  });
  const data = unwrapOrThrow(res, `login ${principalType}:${email}`);
  if (typeof data?.accessToken !== "string") {
    throw new Error(`missing access token for ${email}`);
  }
  return data.accessToken;
}

module.exports = {
  request,
  unwrapOrThrow,
  login
};

