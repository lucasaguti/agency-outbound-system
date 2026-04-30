/* eslint-disable no-console */

const WEB_BASE = process.env.WEB_BASE ?? "http://localhost:3000";
const API_BASE = process.env.API_BASE ?? "http://localhost:4000/api";
const OPERATOR_EMAIL = process.env.STEP19_OPERATOR_EMAIL ?? "admin@agency-outbound.test";
const OPERATOR_PASSWORD = process.env.STEP19_OPERATOR_PASSWORD ?? "Admin123!";
const CLIENT_EMAIL = process.env.STEP19_CLIENT_EMAIL ?? "manager@acme.test";
const CLIENT_PASSWORD = process.env.STEP19_CLIENT_PASSWORD ?? "Client123!";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function req(url, options = {}) {
  const response = await fetch(url, options);
  const text = await response.text();
  return { response, text };
}

async function login(principalType, email, password) {
  const { response, text } = await req(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ principalType, email, password })
  });

  if (!response.ok) {
    throw new Error(`Login failed (${principalType}) status=${response.status} body=${text}`);
  }

  const parsed = JSON.parse(text);
  assert(parsed?.success === true, "Expected wrapped success response");
  assert(typeof parsed?.data?.accessToken === "string", "Missing accessToken in login response");
  return parsed.data.accessToken;
}

async function checkRedirect(path, expectedLocation, cookieHeader) {
  const { response } = await req(`${WEB_BASE}${path}`, {
    method: "GET",
    redirect: "manual",
    headers: cookieHeader ? { cookie: cookieHeader } : undefined
  });

  assert(response.status >= 300 && response.status < 400, `Expected redirect for ${path}, got ${response.status}`);
  const location = response.headers.get("location") || "";
  assert(location.includes(expectedLocation), `Expected redirect ${path} -> ${expectedLocation}, got ${location}`);
}

async function checkOk(path, cookieHeader) {
  const { response } = await req(`${WEB_BASE}${path}`, {
    method: "GET",
    headers: cookieHeader ? { cookie: cookieHeader } : undefined
  });
  assert(response.status === 200, `Expected 200 for ${path}, got ${response.status}`);
}

async function main() {
  console.log("step19-smoke:start", { WEB_BASE, API_BASE });

  await checkOk("/login");
  await checkRedirect("/admin", "/login", undefined);

  const operatorToken = await login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD);
  const operatorCookie = `web-console.access-token=${encodeURIComponent(operatorToken)}`;

  await checkOk("/admin", operatorCookie);
  await checkOk("/operator", operatorCookie);
  await checkRedirect("/client", "/operator", operatorCookie);

  const clientToken = await login("client", CLIENT_EMAIL, CLIENT_PASSWORD);
  const clientCookie = `web-console.access-token=${encodeURIComponent(clientToken)}`;

  await checkOk("/client", clientCookie);
  await checkRedirect("/admin", "/client", clientCookie);
  await checkRedirect("/operator", "/client", clientCookie);

  console.log("step19-smoke:ok", {
    checked: [
      "unauthenticated redirect",
      "operator matrix",
      "client matrix"
    ]
  });
}

main().catch((error) => {
  console.error("step19-smoke:failed", error);
  process.exitCode = 1;
});

