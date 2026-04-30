const BASE_URL = process.env.WEB_CONSOLE_BASE_URL ?? process.argv[2] ?? "http://localhost:3000";

const ROUTES = ["/", "/admin", "/operator", "/client"];

async function checkRoute(route) {
  const url = `${BASE_URL}${route}`;
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "text/html"
    }
  });

  if (!response.ok) {
    throw new Error(`Route check failed for ${url}: HTTP ${response.status}`);
  }

  return {
    route,
    status: response.status
  };
}

async function main() {
  console.log(`[step18-smoke] target: ${BASE_URL}`);

  for (const route of ROUTES) {
    const result = await checkRoute(route);
    console.log(`[step18-smoke] OK ${result.route} (${result.status})`);
  }

  console.log("[step18-smoke] All consolidated web-console routes are reachable.");
}

main().catch((error) => {
  console.error("[step18-smoke] failed:", error);
  process.exitCode = 1;
});
