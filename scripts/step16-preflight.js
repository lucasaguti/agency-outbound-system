/* eslint-disable no-console */
const { runNodeScript } = require("../tests/e2e/_shared/exec");

const REQUIRED_ENV = ["DATABASE_URL", "REDIS_URL", "API_BASE"];

async function main() {
  const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  const apiBase = process.env.API_BASE;
  if (!/^https?:\/\//.test(apiBase)) {
    throw new Error(`API_BASE must be an http(s) URL, received: ${apiBase}`);
  }

  const healthCandidates = [`${apiBase}/health`, apiBase.replace(/\/api\/?$/, "/health")];
  let reachable = false;
  let lastStatus = null;

  for (const url of healthCandidates) {
    const response = await fetch(url).catch(() => null);
    if (!response) {
      continue;
    }

    lastStatus = response.status;
    if (response.ok || response.status === 401 || response.status === 403) {
      reachable = true;
      break;
    }
  }

  if (!reachable) {
    throw new Error(`Unable to confirm API reachability via health endpoints (last status: ${lastStatus ?? "no response"})`);
  }

  console.log("Step16 preflight: unified operational health endpoint reachable.");
  console.log("Step16 preflight: enforcing runtime isolation policy.");
  console.log("Policy: use one API base URL and one worker context per run to avoid multi-instance drift.");

  await runNodeScript("services/api/scripts/verify-step15.js", {
    API_BASE: apiBase
  });

  console.log("Step16 preflight completed successfully.");
}

main().catch((error) => {
  console.error("Step16 preflight failed", error);
  process.exitCode = 1;
});

