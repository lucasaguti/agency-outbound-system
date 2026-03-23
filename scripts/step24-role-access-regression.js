/* eslint-disable no-console */

const WEB_BASE = process.env.WEB_BASE ?? "http://localhost:3000";
const API_BASE = process.env.API_BASE ?? "http://localhost:4000/api";

const ADMIN_EMAIL = process.env.STEP24_ADMIN_EMAIL ?? "admin@agencyos.local";
const ADMIN_PASSWORD = process.env.STEP24_ADMIN_PASSWORD ?? "OperatorPass123!";
const OPERATOR_EMAIL = process.env.STEP24_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP24_OPERATOR_PASSWORD ?? "OperatorPass123!";
const CLIENT_EMAIL = process.env.STEP24_CLIENT_EMAIL ?? "manager@acme.test";
const CLIENT_PASSWORD = process.env.STEP24_CLIENT_PASSWORD ?? "Client123!";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function req(url, options = {}) {
  const response = await fetch(url, options);
  const text = await response.text();
  return {
    response,
    text,
    requestId: response.headers.get("x-request-id") ?? null
  };
}

async function login(principalType, email, password) {
  const { response, text, requestId } = await req(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ principalType, email, password })
  });

  if (!response.ok) {
    throw new Error(`Login failed (${principalType}:${email}) status=${response.status} body=${text}`);
  }

  const parsed = JSON.parse(text);
  assert(parsed?.success === true, `Expected success login envelope for ${email}`);
  assert(typeof parsed?.data?.accessToken === "string", `Missing accessToken for ${email}`);
  assert(typeof requestId === "string", `Missing x-request-id for login ${email}`);

  return { token: parsed.data.accessToken, requestId };
}

async function expectRedirect(path, cookieHeader, expectedContains) {
  const { response } = await req(`${WEB_BASE}${path}`, {
    method: "GET",
    redirect: "manual",
    headers: cookieHeader ? { cookie: cookieHeader } : undefined
  });
  assert(response.status >= 300 && response.status < 400, `Expected redirect for ${path}, got ${response.status}`);
  const location = response.headers.get("location") ?? "";
  assert(
    location.includes(expectedContains),
    `Expected redirect for ${path} to include '${expectedContains}', got '${location}'`
  );
}

async function expectOk(path, cookieHeader) {
  const { response } = await req(`${WEB_BASE}${path}`, {
    method: "GET",
    headers: cookieHeader ? { cookie: cookieHeader } : undefined
  });
  assert(response.status === 200, `Expected 200 for ${path}, got ${response.status}`);
}

async function main() {
  // Unauthenticated protection
  await expectRedirect("/admin", undefined, "/login");
  await expectRedirect("/operator", undefined, "/login");
  await expectRedirect("/client", undefined, "/login");

  // Invalid session recovery
  await expectRedirect("/admin", "web-console.access-token=invalid-token", "/login");

  // Admin matrix
  const adminLogin = await login("operator", ADMIN_EMAIL, ADMIN_PASSWORD);
  const adminCookie = `web-console.access-token=${encodeURIComponent(adminLogin.token)}`;
  await expectOk("/admin", adminCookie);
  await expectOk("/operator", adminCookie);
  await expectRedirect("/client", adminCookie, "/");

  // Operator matrix
  const operatorLogin = await login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD);
  const operatorCookie = `web-console.access-token=${encodeURIComponent(operatorLogin.token)}`;
  await expectOk("/admin", operatorCookie);
  await expectOk("/operator", operatorCookie);
  await expectRedirect("/client", operatorCookie, "/");

  // Client matrix
  const clientLogin = await login("client", CLIENT_EMAIL, CLIENT_PASSWORD);
  const clientCookie = `web-console.access-token=${encodeURIComponent(clientLogin.token)}`;
  await expectOk("/client", clientCookie);
  await expectRedirect("/admin", clientCookie, "/client");
  await expectRedirect("/operator", clientCookie, "/client");

  // Logout-cleared session behavior (cookie removed)
  await expectRedirect("/client", undefined, "/login");

  console.log("step24-role-access-regression:ok", {
    loginRequestIds: {
      admin: adminLogin.requestId,
      operator: operatorLogin.requestId,
      client: clientLogin.requestId
    },
    checks: ["unauthenticated", "invalid-session", "admin-matrix", "operator-matrix", "client-matrix", "logout-clear"]
  });
}

main().catch((error) => {
  console.error("step24-role-access-regression:failed", error);
  process.exitCode = 1;
});

