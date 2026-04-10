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
  const schema = "packages/db/prisma/schema.prisma";
  const migration =
    "packages/db/prisma/migrations/20260410030500_step91_sending_identity_dns_provider_abstraction_provisioning_and_idempotent_orchestration/migration.sql";
  const dnsService = "services/api/src/modules/sending-identities/sending-identity-dns.service.ts";
  const moduleFile = "services/api/src/modules/sending-identities/sending-identities.module.ts";
  const controller = "services/api/src/modules/sending-identities/sending-identities.controller.ts";
  const adapterContract = "services/api/src/modules/sending-identities/dns-providers/dns-provider-adapter.ts";
  const manualAdapter = "services/api/src/modules/sending-identities/dns-providers/manual-dns-provider.adapter.ts";
  const cloudflareAdapter = "services/api/src/modules/sending-identities/dns-providers/cloudflare-dns-provider.adapter.ts";
  const route53Adapter = "services/api/src/modules/sending-identities/dns-providers/route53-dns-provider.adapter.ts";
  const provisionDto = "services/api/src/modules/sending-identities/dto/provision-sending-identity-dns.dto.ts";
  const provisionResponseDto = "services/api/src/modules/sending-identities/dto/sending-identity-dns-provisioning.dto.ts";
  const webApi = "apps/web-console/src/features/admin/sending-identities/api/create-sending-identities-api.ts";

  [
    schema,
    migration,
    dnsService,
    moduleFile,
    controller,
    adapterContract,
    manualAdapter,
    cloudflareAdapter,
    route53Adapter,
    provisionDto,
    provisionResponseDto,
    webApi,
    "package.json"
  ].forEach(ensureExists);

  ensureContains(schema, "enum SendingIdentityDnsProviderMode", "provider mode enum");
  ensureContains(schema, "enum SendingIdentityDnsProvisioningStatus", "provisioning status enum");
  ensureContains(schema, "model SendingIdentityDnsProvisioningSession", "provisioning session model");

  ensureContains(migration, "CREATE TABLE IF NOT EXISTS \"SendingIdentityDnsProvisioningSession\"", "provisioning session table migration");
  ensureContains(migration, "idempotencyKey", "idempotency key persistence");

  ensureContains(adapterContract, "abstract class DnsProviderAdapter", "provider adapter abstraction");
  ensureContains(adapterContract, "supportsAutoProvisioning()", "auto provisioning capability method");
  ensureContains(adapterContract, "buildManualInstructions", "manual instruction builder contract");

  ensureContains(manualAdapter, "class ManualDnsProviderAdapter", "manual adapter implementation");
  ensureContains(manualAdapter, "DNS_MANUAL_PROVISIONING_REQUIRED", "manual mode instruction reason code");
  ensureContains(cloudflareAdapter, "class CloudflareDnsProviderAdapter", "cloudflare placeholder adapter");
  ensureContains(route53Adapter, "class Route53DnsProviderAdapter", "route53 placeholder adapter");

  ensureContains(dnsService, "async provisionRecords(", "dns provisioning orchestration method");
  ensureContains(dnsService, "sendingIdentityId_idempotencyKey", "idempotency lookup");
  ensureContains(dnsService, "dns_provisioning_requested", "provisioning requested event");
  ensureContains(dnsService, "dns_provisioning_completed", "provisioning completed event path");
  ensureContains(dnsService, "dns_provisioning_manual_required", "manual-required event path");

  ensureContains(controller, "@Post(\":identityId/dns/provision\")", "provision endpoint");
  ensureContains(controller, "@Get(\":identityId/dns/provisioning-session\")", "provisioning session endpoint");
  ensureContains(moduleFile, "SendingIdentityDnsService", "dns service module registration");

  ensureContains(webApi, "provisionDns(identityId: string", "web API provision method");
  ensureContains(webApi, "getDnsProvisioningSession(identityId: string)", "web API provisioning session method");

  ensureContains(
    "package.json",
    "step91:sending-identity-dns-provider-abstraction-provisioning-and-idempotent-orchestration",
    "step91 script wiring"
  );
  ensureContains(
    "package.json",
    "verify:step91-sending-identity-dns-provider-abstraction-provisioning-and-idempotent-orchestration",
    "verify step91 script wiring"
  );

  console.log("verify-step-91-sending-identity-dns-provider-abstraction-provisioning-and-idempotent-orchestration:ok", {
    verified: [
      schema,
      migration,
      dnsService,
      moduleFile,
      controller,
      adapterContract,
      manualAdapter,
      cloudflareAdapter,
      route53Adapter,
      provisionDto,
      provisionResponseDto,
      webApi,
      "package.json"
    ]
  });
}

main();

