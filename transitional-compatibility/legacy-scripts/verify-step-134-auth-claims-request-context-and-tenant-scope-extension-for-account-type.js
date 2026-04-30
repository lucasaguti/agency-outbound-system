/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

function read(file) {
  return fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
}

function ensureExists(file) {
  if (!fs.existsSync(path.resolve(process.cwd(), file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const text = read(file);
  if (!text.includes(needle)) {
    throw new Error(`Expected ${label} in ${file}`);
  }
}

function main() {
  const authTypes = "services/api/src/modules/auth/auth.types.ts";
  const requestContextType = "services/api/src/common/types/request-context.ts";
  const authGuard = "services/api/src/common/guards/auth.guard.ts";
  const requestContextDecorator = "services/api/src/common/decorators/request-context.decorator.ts";
  const tenantScopeUtil = "services/api/src/common/guards/tenant-scope.util.ts";
  const authService = "services/api/src/modules/auth/auth.service.ts";
  const packageJson = "package.json";

  [
    authTypes,
    requestContextType,
    authGuard,
    requestContextDecorator,
    tenantScopeUtil,
    authService,
    packageJson
  ].forEach(ensureExists);

  // Claims/auth payload expansion for ownership account scope.
  ensureContains(authTypes, "ownershipAccountType?: TenantAccountType", "auth ownership account type claim");
  ensureContains(authTypes, "rootTenantId?: string", "auth root tenant claim");
  ensureContains(authTypes, "scopedClientId?: string", "auth scoped client claim");

  // Request context extension beyond client-only assumptions.
  ensureContains(requestContextType, "ownershipAccountType?: TenantAccountType", "request context ownership account type");
  ensureContains(requestContextType, "campaignScopeType?: CampaignType", "request context campaign scope type");
  ensureContains(requestContextType, "requiresClientScope?: boolean", "request context client scope requirement flag");

  // Tenant-scope helper groundwork for campaign-type-aware checks.
  ensureContains(tenantScopeUtil, "resolveEffectiveClientScopeFromAuth", "auth client scope resolver");
  ensureContains(tenantScopeUtil, "resolveEffectiveClientScopeFromContext", "context client scope resolver");
  ensureContains(tenantScopeUtil, "campaignTypeRequiresClientScope", "campaign type client scope helper");

  // Guard and request context integration.
  ensureContains(authGuard, "x-client-scope-id", "tenant scope header support");
  ensureContains(authGuard, "x-campaign-type", "campaign-type-aware scope header support");
  ensureContains(authGuard, "campaignTypeRequiresClientScope", "guard campaign-type-aware scope check");
  ensureContains(requestContextDecorator, "campaignScopeType", "context campaign scope projection");
  ensureContains(requestContextDecorator, "ownershipAccountType", "context ownership account projection");

  // Auth service claims compatibility path includes expanded scope fields.
  ensureContains(authService, "rootTenantId: user.clientId", "client principal root tenant claim assignment");
  ensureContains(authService, "scopedClientId: user.clientId", "client principal scoped client assignment");
  ensureContains(authService, "ownershipAccountType", "client principal ownership account type assignment");

  // Script wiring.
  ensureContains(
    packageJson,
    "step134:auth-claims-request-context-and-tenant-scope-extension-for-account-type",
    "step134 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step134-auth-claims-request-context-and-tenant-scope-extension-for-account-type",
    "verify:step134 script wiring"
  );

  console.log("verify-step-134-auth-claims-request-context-and-tenant-scope-extension-for-account-type:ok", {
    verified: [
      authTypes,
      requestContextType,
      authGuard,
      requestContextDecorator,
      tenantScopeUtil,
      authService,
      packageJson
    ]
  });
}

main();

