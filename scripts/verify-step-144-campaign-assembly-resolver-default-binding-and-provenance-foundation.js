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
  const resolverFile = "services/api/src/modules/campaigns/campaign-assembly-resolver.ts";
  const campaignsService = "services/api/src/modules/campaigns/campaigns.service.ts";
  const packageJson = "package.json";

  [resolverFile, campaignsService, packageJson].forEach(ensureExists);

  // Resolver existence + foundation contract.
  ensureContains(resolverFile, "export interface CampaignAssemblyResolverInput", "assembly resolver input contract");
  ensureContains(resolverFile, "export interface CampaignAssemblyResolverOutput", "assembly resolver output contract");
  ensureContains(resolverFile, "assemblySource: AssemblySource", "assembly source provenance field");
  ensureContains(resolverFile, "resolvedByPolicyContract", "policy contract provenance field");
  ensureContains(resolverFile, "resolvedAt", "resolution timestamp provenance field");
  ensureContains(resolverFile, "components:", "per-component provenance structure");
  ensureContains(resolverFile, "resolvedDefaultsSnapshot", "resolved defaults snapshot provenance field");

  // Business default binding branches.
  ensureContains(resolverFile, "if (input.campaignType === CampaignType.BUSINESS", "business campaign resolver branch");
  ensureContains(resolverFile, "resolveDefaultPlaybookVersionId", "playbook version default resolver");
  ensureContains(resolverFile, "resolveDefaultSequencePresetId", "sequence preset default resolver");
  ensureContains(resolverFile, "resolveDefaultOfferProfileId", "offer default resolver");
  ensureContains(resolverFile, "resolveDefaultClientProfileId", "client profile default resolver");

  // Agency explicit assembly behavior guard.
  ensureContains(resolverFile, "if (input.campaignType === CampaignType.AGENCY)", "agency explicit behavior branch");
  ensureContains(resolverFile, "Agency campaign requires explicit assembly dependencies", "agency explicit dependency guard");

  // Service integration before dependency graph validation + persistence.
  ensureContains(campaignsService, "const resolvedAssembly = await resolveCampaignAssembly(", "assembly resolver service integration");
  ensureContains(campaignsService, "clientProfileId: resolvedAssembly.clientProfileId", "resolved client profile dependency wiring");
  ensureContains(campaignsService, "playbookVersionId: resolvedAssembly.playbookVersionId", "resolved playbook version dependency wiring");
  ensureContains(campaignsService, "offerProfileId: resolvedAssembly.offerProfileId", "resolved offer dependency wiring");
  ensureContains(campaignsService, "sequencePresetId: resolvedAssembly.sequencePresetId", "resolved sequence preset dependency wiring");
  ensureContains(campaignsService, "templateSet: this.toJsonInput(resolvedAssembly.templateSet)", "resolved templateSet persistence with provenance");

  // Script wiring.
  ensureContains(
    packageJson,
    "step144:campaign-assembly-resolver-default-binding-and-provenance-foundation",
    "step144 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step144-campaign-assembly-resolver-default-binding-and-provenance-foundation",
    "verify:step144 script wiring"
  );

  console.log("verify-step-144-campaign-assembly-resolver-default-binding-and-provenance-foundation:ok", {
    verified: [resolverFile, campaignsService, packageJson]
  });
}

main();

