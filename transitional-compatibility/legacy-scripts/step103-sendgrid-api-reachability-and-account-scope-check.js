/* eslint-disable no-console */
const https = require("node:https");

function readEnv(name, fallback = "") {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : fallback;
}

function requestJson({ method, url, apiKey }) {
  return new Promise((resolve) => {
    const req = https.request(
      url,
      {
        method,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        }
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          const bodyText = Buffer.concat(chunks).toString("utf8");
          let bodyJson = null;
          try {
            bodyJson = bodyText ? JSON.parse(bodyText) : null;
          } catch {
            bodyJson = null;
          }

          resolve({
            ok: (res.statusCode ?? 500) >= 200 && (res.statusCode ?? 500) < 300,
            statusCode: res.statusCode ?? 500,
            headers: res.headers,
            bodyText,
            bodyJson
          });
        });
      }
    );

    req.on("error", (error) => {
      resolve({
        ok: false,
        statusCode: 0,
        headers: {},
        bodyText: "",
        bodyJson: null,
        error: error instanceof Error ? error.message : String(error)
      });
    });

    req.end();
  });
}

function summarizeStatus(statusCode) {
  if (statusCode === 0) return "network_unreachable";
  if (statusCode === 401) return "auth_invalid_api_key";
  if (statusCode === 403) return "auth_forbidden_or_missing_scope";
  if (statusCode === 404) return "resource_not_found_or_account_mismatch";
  if (statusCode >= 500) return "sendgrid_server_error";
  if (statusCode >= 200 && statusCode < 300) return "ok";
  return "unexpected_status";
}

async function main() {
  const apiKey = readEnv("SENDGRID_API_KEY");
  const apiBase = readEnv("SENDGRID_AUTH_DOMAIN_API_BASE_URL", "https://api.sendgrid.com").replace(/\/+$/, "");
  const providerExternalId = readEnv("SENDGRID_TEST_PROVIDER_EXTERNAL_ID");

  if (!apiKey) {
    throw new Error("Missing SENDGRID_API_KEY");
  }

  if (!apiKey.startsWith("SG.")) {
    throw new Error("SENDGRID_API_KEY does not look valid (expected SG.*)");
  }

  const baseReachability = await requestJson({
    method: "GET",
    url: `${apiBase}/v3/whitelabel/domains`,
    apiKey
  });

  const checks = [
    {
      name: "list_authenticated_domains",
      method: "GET",
      endpoint: "/v3/whitelabel/domains",
      statusCode: baseReachability.statusCode,
      summary: summarizeStatus(baseReachability.statusCode),
      ok: baseReachability.ok,
      error: baseReachability.error ?? null,
      responseSnippet:
        (baseReachability.bodyText || "").slice(0, 400) ||
        (baseReachability.error ? String(baseReachability.error) : "") ||
        null
    }
  ];

  if (providerExternalId) {
    const getById = await requestJson({
      method: "GET",
      url: `${apiBase}/v3/whitelabel/domains/${encodeURIComponent(providerExternalId)}`,
      apiKey
    });

    checks.push({
      name: "get_authenticated_domain_by_id",
      method: "GET",
      endpoint: `/v3/whitelabel/domains/${providerExternalId}`,
      statusCode: getById.statusCode,
      summary: summarizeStatus(getById.statusCode),
      ok: getById.ok,
      error: getById.error ?? null,
      responseSnippet: (getById.bodyText || "").slice(0, 400) || null
    });

    const validateById = await requestJson({
      method: "POST",
      url: `${apiBase}/v3/whitelabel/domains/${encodeURIComponent(providerExternalId)}/validate`,
      apiKey
    });

    checks.push({
      name: "validate_authenticated_domain_by_id",
      method: "POST",
      endpoint: `/v3/whitelabel/domains/${providerExternalId}/validate`,
      statusCode: validateById.statusCode,
      summary: summarizeStatus(validateById.statusCode),
      ok: validateById.ok,
      error: validateById.error ?? null,
      responseSnippet: (validateById.bodyText || "").slice(0, 400) || null
    });
  }

  const hasAnySuccess = checks.some((check) => check.ok);
  const reachability = checks[0].statusCode !== 0;

  console.log(
    JSON.stringify(
      {
        event: "sendgrid_api_reachability_and_account_scope_check",
        timestamp: new Date().toISOString(),
        apiBase,
        providerExternalId: providerExternalId || null,
        reachability,
        hasAnySuccess,
        checks,
        guidance: {
          status401: "API key invalid/expired.",
          status403: "API key lacks permissions for authenticated domains.",
          status404: "External ID not found in this SendGrid account (account mismatch or wrong id).",
          status0: "Network/DNS/TLS issue reaching SendGrid from this environment."
        }
      },
      null,
      2
    )
  );

  if (!reachability || !hasAnySuccess) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(
    JSON.stringify(
      {
        event: "sendgrid_api_reachability_and_account_scope_check_failed",
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : String(error)
      },
      null,
      2
    )
  );
  process.exit(1);
});

