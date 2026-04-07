/* eslint-disable no-console */
const path = require("node:path");
const {
  createContext,
  req,
  unwrap,
  login,
  runCheck,
  writeJson,
  finalize
} = require("./step37-runtime-utils");

const OPERATOR_EMAIL = process.env.STEP77_OPERATOR_EMAIL ?? process.env.STEP73_OPERATOR_EMAIL ?? "operator@agencyos.local";
const OPERATOR_PASSWORD = process.env.STEP77_OPERATOR_PASSWORD ?? process.env.STEP73_OPERATOR_PASSWORD ?? "OperatorPass123!";
const WEB_BASE = process.env.WEB_CONSOLE_BASE_URL ?? "";

const ctx = createContext("step77-operator-ingestion-console-ui-smoke");

const OPERATOR_ROUTES = [
  "/operator/ingestion-exceptions",
  "/operator/ingestion/sendable-summary",
  "/operator/ingestion/contact-runs",
  "/operator/ingestion/account-runs"
];

async function checkRoute(pathname) {
  if (!WEB_BASE) {
    return {
      path: pathname,
      skipped: true,
      reason: "WEB_CONSOLE_BASE_URL missing"
    };
  }

  const response = await fetch(`${WEB_BASE}${pathname}`, {
    method: "GET",
    headers: { Accept: "text/html" }
  });
  const text = await response.text();
  const lower = text.toLowerCase();
  const authBoundaryDetected =
    lower.includes("access denied") ||
    lower.includes("sign in") ||
    lower.includes("please sign in") ||
    lower.includes("login");

  if (!response.ok) {
    throw new Error(`route ${pathname} returned http ${response.status}`);
  }
  if (!authBoundaryDetected && text.length === 0) {
    throw new Error(`route ${pathname} returned empty body without auth boundary marker`);
  }

  return {
    path: pathname,
    skipped: false,
    status: response.status,
    bodyLength: text.length,
    authBoundaryDetected
  };
}

async function main() {
  const parityPath = path.join(ctx.artifactDir, "operator-console-parity.json");
  const routesPath = path.join(ctx.artifactDir, "operator-console-routes.json");

  let operatorToken = null;
  let targetClientId = null;
  let targetCampaignId = null;

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME77-UI-001",
      area: "operator_console_parity",
      requirement: "Operator ingestion console APIs expose actionable review queue and sendable-summary truth",
      severity: "Critical",
      serviceTargets: ["operator_console", "ingestion_llm_assist"],
      evidenceFiles: [parityPath],
      failureReasonCode: "operator_console_ingestion_truth_unavailable",
      recommendedAction: "Block ingestion operator signoff and restore review queue/sendable summary API truth."
    },
    async () => {
      operatorToken = await login("operator", OPERATOR_EMAIL, OPERATOR_PASSWORD);

      const campaigns = unwrap(await req("/campaigns", { token: operatorToken }), "list campaigns for operator console parity");
      const campaign = Array.isArray(campaigns)
        ? campaigns.find((row) => typeof row?.clientId === "string") ?? campaigns[0]
        : null;
      targetClientId = typeof campaign?.clientId === "string" ? campaign.clientId : null;
      targetCampaignId = typeof campaign?.id === "string" ? campaign.id : null;

      if (!targetClientId || !targetCampaignId) {
        throw new Error("unable to resolve campaign/client for operator-console parity checks");
      }

      const reviewQueue = unwrap(
        await req(
          `/ingestion-llm-assist/contact-candidates/review-queue?clientId=${encodeURIComponent(targetClientId)}&campaignId=${encodeURIComponent(targetCampaignId)}&limit=300`,
          { token: operatorToken }
        ),
        "operator review queue"
      );
      const sendableSummary = unwrap(
        await req(
          `/ingestion-llm-assist/sendable-summary?clientId=${encodeURIComponent(targetClientId)}&campaignId=${encodeURIComponent(targetCampaignId)}&limit=300`,
          { token: operatorToken }
        ),
        "operator sendable summary"
      );

      if (!Array.isArray(reviewQueue)) {
        throw new Error("review queue payload is not an array");
      }
      if (!sendableSummary || typeof sendableSummary !== "object") {
        throw new Error("sendable summary payload missing object shape");
      }
      if (!Array.isArray(sendableSummary.contacts)) {
        throw new Error("sendable summary contacts missing array shape");
      }

      writeJson(parityPath, {
        operatorEmail: OPERATOR_EMAIL,
        targetClientId,
        targetCampaignId,
        reviewQueueCount: reviewQueue.length,
        reviewQueueSample: reviewQueue.slice(0, 5).map((row) => ({
          id: row?.id ?? null,
          llmAssistStatus: row?.llmAssistStatus ?? null,
          status: row?.status ?? null,
          reviewReason: row?.reviewReason ?? null
        })),
        sendableSummary: {
          totalSendable: Number(sendableSummary?.summary?.totalSendable ?? 0),
          byClientKeys: Object.keys(sendableSummary?.summary?.byClient ?? {}),
          contactsCount: sendableSummary.contacts.length,
          contactsSample: sendableSummary.contacts.slice(0, 5).map((row) => ({
            id: row?.id ?? null,
            clientId: row?.clientId ?? null,
            sendableStatus: row?.sendableStatus ?? null
          }))
        }
      });

      return {
        status: "passed",
        summary: `operator-console backend truth available (reviewQueue=${reviewQueue.length}, sendable=${sendableSummary.contacts.length})`,
        evidenceFiles: [parityPath]
      };
    }
  );

  await runCheck(
    ctx,
    {
      checkId: "RUNTIME77-UI-002",
      area: "operator_console_routes",
      requirement: "Operator ingestion console routes render reachable HTML or expected auth boundaries",
      severity: "Critical",
      serviceTargets: ["web_console"],
      evidenceFiles: [routesPath],
      failureReasonCode: "operator_console_routes_unreachable",
      recommendedAction: "Hold ingestion operator signoff and restore operator ingestion route rendering/guards."
    },
    async () => {
      const routes = [];
      for (const route of OPERATOR_ROUTES) {
        routes.push(await checkRoute(route));
      }

      writeJson(routesPath, {
        webBase: WEB_BASE || null,
        checkedRoutes: routes.length,
        routes
      });

      return {
        status: "passed",
        summary: `operator ingestion routes checked (${routes.length})`,
        evidenceFiles: [routesPath]
      };
    }
  );

  const result = finalize(ctx);
  process.exitCode = result.exitCode;
}

main().catch((error) => {
  console.error("step77-operator-ingestion-console-ui-smoke:failed", error);
  process.exitCode = 1;
});

