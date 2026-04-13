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
  const envFile = "packages/config/src/env.ts";
  const adapterContract = "services/api/src/modules/sending-identities/provider-auth-providers/provider-auth-adapter.ts";
  const sendgridAdapter = "services/api/src/modules/sending-identities/provider-auth-providers/sendgrid-authenticated-domain.adapter.ts";
  const dtoFile = "services/api/src/modules/sending-identities/dto/provider-auth.dto.ts";
  const serviceFile = "services/api/src/modules/sending-identities/sending-identities.service.ts";
  const controllerFile = "services/api/src/modules/sending-identities/sending-identities.controller.ts";
  const moduleFile = "services/api/src/modules/sending-identities/sending-identities.module.ts";
  const envExample = ".env.example";

  [envFile, adapterContract, sendgridAdapter, dtoFile, serviceFile, controllerFile, moduleFile, envExample, "package.json"].forEach(
    ensureExists
  );

  ensureContains(envFile, "SENDGRID_AUTH_DOMAIN_SYNC_ENABLED", "sendgrid provider feature flag env");
  ensureContains(envFile, "SENDGRID_AUTH_DOMAIN_API_BASE_URL", "sendgrid provider api base env");

  ensureContains(adapterContract, "abstract class ProviderAuthAdapter", "provider adapter contract");
  ensureContains(sendgridAdapter, "class SendGridAuthenticatedDomainAdapter", "sendgrid provider adapter implementation");
  ensureContains(sendgridAdapter, "provisionAuthenticatedDomain", "sendgrid provision flow");
  ensureContains(sendgridAdapter, "syncAuthenticatedDomain", "sendgrid sync flow");
  ensureContains(sendgridAdapter, "normalizeExpectedDnsRecords", "sendgrid dns normalization");

  ensureContains(serviceFile, "getProviderSummary", "provider summary read path");
  ensureContains(serviceFile, "provisionSendgridProvider", "provider provision service path");
  ensureContains(serviceFile, "syncSendgridProvider", "provider sync service path");
  ensureContains(serviceFile, "sendingIdentityProviderAuthSnapshot.create", "provider snapshot persistence");
  ensureContains(serviceFile, "sendgrid_provider_feature_disabled", "feature-disabled reason code");
  ensureContains(serviceFile, "sendgrid_provider_dns_drift_detected", "dns drift evidence reason code");
  ensureContains(serviceFile, "sending_identity.provider_sendgrid_provision_completed", "provider provision event");
  ensureContains(serviceFile, "sending_identity.provider_sendgrid_sync_completed", "provider sync event");
  ensureContains(serviceFile, "sending_identity.provider_sendgrid_sync_failed", "provider sync failed event");

  ensureContains(controllerFile, ':identityId/provider/summary', "provider summary endpoint");
  ensureContains(controllerFile, ':identityId/provider/sendgrid/provision', "provider provision endpoint");
  ensureContains(controllerFile, ':identityId/provider/sendgrid/sync', "provider sync endpoint");

  ensureContains(moduleFile, "SendGridAuthenticatedDomainAdapter", "provider adapter DI wiring");
  ensureContains(envExample, "SENDGRID_AUTH_DOMAIN_SYNC_ENABLED", "example env provider flag");

  ensureContains("package.json", "step96:sendgrid-authenticated-domain-api-integration-and-provider-sync", "step96 script wiring");
  ensureContains("package.json", "verify:step96-sendgrid-authenticated-domain-api-integration-and-provider-sync", "verify step96 script wiring");

  console.log("verify-step-96-sendgrid-authenticated-domain-api-integration-and-provider-sync:ok", {
    verified: [
      envFile,
      adapterContract,
      sendgridAdapter,
      dtoFile,
      serviceFile,
      controllerFile,
      moduleFile,
      envExample,
      "package.json"
    ]
  });
}

main();

