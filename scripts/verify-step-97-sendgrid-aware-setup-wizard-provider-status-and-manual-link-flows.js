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
  const apiFacade = "apps/web-console/src/features/admin/sending-identities/api/create-sending-identities-api.ts";
  const wizard = "apps/web-console/src/features/admin/sending-identities/sending-identity-setup-wizard-screen.tsx";
  const detail = "apps/web-console/src/features/admin/sending-identities/sending-identity-detail-screen.tsx";
  const providerDto = "services/api/src/modules/sending-identities/dto/provider-auth.dto.ts";
  const controller = "services/api/src/modules/sending-identities/sending-identities.controller.ts";
  const service = "services/api/src/modules/sending-identities/sending-identities.service.ts";

  [apiFacade, wizard, detail, providerDto, controller, service, "package.json"].forEach(ensureExists);

  ensureContains(apiFacade, "getProviderSummary", "provider summary api method");
  ensureContains(apiFacade, "provisionProviderSendgrid", "provider provision api method");
  ensureContains(apiFacade, "syncProviderSendgrid", "provider sync api method");
  ensureContains(apiFacade, "linkExistingProviderSendgrid", "manual link api method");

  ensureContains(providerDto, "class SendGridProviderLinkExistingDto", "manual link dto");
  ensureContains(controller, "/provider/sendgrid/link-existing", "manual link endpoint");
  ensureContains(service, "linkExistingSendgridProvider", "manual link service flow");

  ensureContains(detail, "SendGrid provider readiness", "detail provider summary section");
  ensureContains(detail, "providerAuthStatus", "detail provider status rendering");
  ensureContains(detail, "Link existing and sync", "detail manual link CTA");
  ensureContains(detail, "Provider-vs-internal DNS drift", "detail provider drift evidence section");
  ensureContains(detail, "providerStatusTone", "provider status badge mapping");

  ensureContains(wizard, "SendGrid provider setup", "wizard provider setup section");
  ensureContains(wizard, "Provision in SendGrid", "wizard provider provision CTA");
  ensureContains(wizard, "Sync provider status", "wizard provider sync CTA");
  ensureContains(wizard, "Manual link existing authenticated domain", "wizard manual link section");
  ensureContains(wizard, "DNS readiness and provider readiness are separate", "wizard readiness distinction copy");

  ensureContains("package.json", "step97:sendgrid-aware-setup-wizard-provider-status-and-manual-link-flows", "step97 script wiring");
  ensureContains(
    "package.json",
    "verify:step97-sendgrid-aware-setup-wizard-provider-status-and-manual-link-flows",
    "verify step97 script wiring"
  );

  console.log("verify-step-97-sendgrid-aware-setup-wizard-provider-status-and-manual-link-flows:ok", {
    verified: [apiFacade, wizard, detail, providerDto, controller, service, "package.json"]
  });
}

main();

