/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

function ensureExists(file) {
  if (!fs.existsSync(path.resolve(process.cwd(), file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const text = fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
  if (!text.includes(needle)) {
    throw new Error(`Expected ${label} in ${file}`);
  }
}

function main() {
  const sendingIdentitiesService = "services/api/src/modules/sending-identities/sending-identities.service.ts";
  const sendingIdentitiesController = "services/api/src/modules/sending-identities/sending-identities.controller.ts";
  const messagesService = "services/api/src/modules/messages/messages.service.ts";
  const workerMain = "services/worker/src/main.ts";
  const sendingIdentitiesApi = "apps/web-console/src/features/admin/sending-identities/api/create-sending-identities-api.ts";
  const setupWizard = "apps/web-console/src/features/admin/sending-identities/sending-identity-setup-wizard-screen.tsx";
  const detailScreen = "apps/web-console/src/features/admin/sending-identities/sending-identity-detail-screen.tsx";
  const listScreen = "apps/web-console/src/features/admin/sending-identities/sending-identities-screen.tsx";

  [
    sendingIdentitiesService,
    sendingIdentitiesController,
    messagesService,
    workerMain,
    sendingIdentitiesApi,
    setupWizard,
    detailScreen,
    listScreen,
    "package.json"
  ].forEach(ensureExists);

  ensureContains(sendingIdentitiesService, "sendgrid_provider_not_ready_for_activation", "activation provider-ready reason code");
  ensureContains(sendingIdentitiesService, "activation_gate_blocked_provider_or_dns", "activation gate hard block path");
  ensureContains(sendingIdentitiesService, "activation_break_glass_used", "activation break-glass event");
  ensureContains(sendingIdentitiesService, "dnsReady", "computed dnsReady projection");
  ensureContains(sendingIdentitiesService, "providerReady", "computed providerReady projection");
  ensureContains(sendingIdentitiesService, "sendEligible", "computed sendEligible projection");

  ensureContains(sendingIdentitiesController, "breakGlassReason", "activation break-glass request contract");

  ensureContains(workerMain, "sendgrid_provider_not_ready_for_send", "automated outbound provider gating reason code");
  ensureContains(workerMain, "sending_identity_provider_not_ready", "automated outbound provider gating skip reason");

  ensureContains(messagesService, "sendgrid_provider_not_ready_for_manual_reply", "manual reply provider gating reason code");
  ensureContains(messagesService, "manual_reply_identity_blocked_provider_not_ready", "manual reply blocked evidence event");
  ensureContains(messagesService, "No provider-ready sending identity found", "manual reply hard block message");

  ensureContains(sendingIdentitiesApi, "activate(identityId: string, input?: { breakGlassReason?: string })", "api break-glass activation signature");
  ensureContains(setupWizard, "breakGlassReason", "wizard break-glass reason wiring");
  ensureContains(detailScreen, "breakGlassReason", "detail break-glass reason wiring");
  ensureContains(listScreen, "breakGlassReason", "list break-glass reason wiring");

  ensureContains("package.json", "step98:sendgrid-provider-ready-gating-outbound-enforcement-and-manual-reply-alignment", "step98 script wiring");
  ensureContains(
    "package.json",
    "verify:step98-sendgrid-provider-ready-gating-outbound-enforcement-and-manual-reply-alignment",
    "verify step98 script wiring"
  );

  console.log("verify-step-98-sendgrid-provider-ready-gating-outbound-enforcement-and-manual-reply-alignment:ok", {
    verified: [
      sendingIdentitiesService,
      sendingIdentitiesController,
      messagesService,
      workerMain,
      sendingIdentitiesApi,
      setupWizard,
      detailScreen,
      listScreen,
      "package.json"
    ]
  });
}

main();

