/* eslint-disable no-console */
const API_BASE = process.env.API_BASE ?? "http://localhost:4000/api";
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@agencyos.local";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "OperatorPass123!";

async function req(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "content-type": "application/json",
      ...(options.cookie ? { cookie: options.cookie } : {}),
      ...(options.headers ?? {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const json = await response.json().catch(() => ({}));
  const setCookie = response.headers.get("set-cookie") ?? "";
  return {
    ok: response.ok,
    status: response.status,
    body: json,
    setCookie
  };
}

function extractCookie(raw) {
  const first = raw.split(";")[0]?.trim();
  if (!first || !first.includes("=")) return null;
  return first;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function main() {
  const health = await req("/health");
  assert(health.status === 200, `health expected 200, got ${health.status}`);

  const preflightUnauthed = await req("/preflight");
  assert(preflightUnauthed.status === 401, `preflight unauth expected 401, got ${preflightUnauthed.status}`);

  const badLogin = await req("/auth/login", {
    method: "POST",
    body: { email: ADMIN_EMAIL, password: "wrong-password" }
  });
  assert(badLogin.status === 401, `bad login expected 401, got ${badLogin.status}`);

  const goodLogin = await req("/auth/login", {
    method: "POST",
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD }
  });
  assert([200, 201].includes(goodLogin.status), `good login expected 200/201, got ${goodLogin.status}`);
  assert(goodLogin.body?.success === true, "good login missing success envelope");
  assert(goodLogin.body?.data?.session?.id, "good login missing session id");
  assert(goodLogin.body?.data?.session?.expiresAt, "good login missing session expiresAt");

  const cookie = extractCookie(goodLogin.setCookie);
  assert(cookie, "good login missing session cookie");

  const session = await req("/auth/session", { cookie });
  assert(session.status === 200, `session expected 200, got ${session.status}`);

  const me = await req("/auth/me", { cookie });
  assert(me.status === 200, `me expected 200, got ${me.status}`);

  const preflightAuthed = await req("/preflight", { cookie });
  assert(preflightAuthed.status === 200, `preflight authed expected 200, got ${preflightAuthed.status}`);

  const logout = await req("/auth/logout", {
    method: "POST",
    cookie,
    headers: {
      origin: process.env.APP_BASE_URL ?? "http://localhost:3000",
      referer: `${process.env.APP_BASE_URL ?? "http://localhost:3000"}/app`
    }
  });
  assert([200, 201].includes(logout.status), `logout expected 200/201, got ${logout.status}`);

  const sessionAfterLogout = await req("/auth/session", { cookie });
  assert(sessionAfterLogout.status === 401, `session after logout expected 401, got ${sessionAfterLogout.status}`);

  const meAfterLogout = await req("/auth/me", { cookie });
  assert(meAfterLogout.status === 401, `me after logout expected 401, got ${meAfterLogout.status}`);

  console.log("Phase 1 acceptance verification passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

