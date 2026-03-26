/* eslint-disable no-console */

const WEB_BASE = process.env.WEB_CONSOLE_BASE_URL ?? "http://localhost:3000";

const ROUTES = [
  "/operator/ingestion/account-runs",
  "/operator/ingestion/contact-runs",
  "/operator/ingestion/sendable-summary",
  "/operator/ingestion-exceptions",
  "/admin/ingestion/account-runs",
  "/admin/ingestion/contact-runs",
  "/admin/ingestion/sendable-summary",
  "/admin/ingestion-exceptions"
];

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function checkRoute(path) {
  const response = await fetch(`${WEB_BASE}${path}`, {
    method: "GET",
    headers: {
      Accept: "text/html"
    }
  });

  const text = await response.text();
  const lower = text.toLowerCase();
  const hasDenied = lower.includes("access denied") || lower.includes("sign in") || lower.includes("please sign in") || lower.includes("surface");

  assert(response.ok, `route ${path} returned http ${response.status}`);
  assert(hasDenied || text.length > 0, `route ${path} returned empty body`);

  return {
    path,
    status: response.status,
    bodyLength: text.length,
    authBoundaryDetected: hasDenied
  };
}

async function main() {
  console.log("[step30-ui-smoke] target:", WEB_BASE);

  const results = [];
  for (const path of ROUTES) {
    const result = await checkRoute(path);
    results.push(result);
    console.log(`[step30-ui-smoke] OK ${path} (${result.status}) boundary=${result.authBoundaryDetected}`);
  }

  console.log("step30-operator-led-candidate-ingestion-console-ui:ok", {
    checked: results.length,
    routes: results.map((item) => item.path)
  });
}

main().catch((error) => {
  console.error("step30-operator-led-candidate-ingestion-console-ui:failed", error);
  process.exitCode = 1;
});

