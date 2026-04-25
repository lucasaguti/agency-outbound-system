import type { CampaignCompositionPolicy, CampaignType, TenantAccountType } from "@repo/db";
import type { LaunchCheckCategory, LaunchCheckEvaluation, LaunchCheckTier } from "./launch-check-taxonomy";

export type CampaignLaunchPolicyContractId =
  | "MINIMAL_BUSINESS_LAUNCH"
  | "GUIDED_BUSINESS_LAUNCH"
  | "GOVERNED_AGENCY_CLIENT_LAUNCH";

export interface CampaignLaunchPolicyContract {
  id: CampaignLaunchPolicyContractId;
  requiredCategories: LaunchCheckCategory[];
  optionalCategories: LaunchCheckCategory[];
  promotedOptionalCategories: LaunchCheckCategory[];
  promotedOptionalCheckKeys: string[];
  campaignTypeGuard?: CampaignType;
  metadata: {
    launchRigor: "minimal" | "guided" | "governed";
    evidenceVerbosity: "standard" | "enhanced";
    governanceVisibility: "business_simplified" | "business_guided" | "agency_explicit";
    defaultOptionalGovernanceCheckKeys: string[];
  };
}

export interface CampaignLaunchPolicyResolverInput {
  accountType?: TenantAccountType | null;
  campaignType?: CampaignType | null;
  contractOverride?: CampaignLaunchPolicyContractId | null;
  clientId?: string | null;
  compositionPolicy?: CampaignCompositionPolicy | null;
}

export interface CampaignLaunchPolicyResolution {
  contract: CampaignLaunchPolicyContract;
  promotedOptionalCategories: LaunchCheckCategory[];
  promotedOptionalCheckKeys: string[];
  requiredCategories: LaunchCheckCategory[];
  optionalCategories: LaunchCheckCategory[];
}

const BASE_REQUIRED_CATEGORIES: LaunchCheckCategory[] = [
  "lead_readiness",
  "message_readiness",
  "delivery_readiness",
  "launch_authority_readiness"
];

const BASE_OPTIONAL_CATEGORIES: LaunchCheckCategory[] = [
  "copy_governance",
  "offer_governance",
  "playbook_governance",
  "preset_governance",
  "strategy_governance",
  "optimization_signals"
];

export const CAMPAIGN_LAUNCH_POLICY_CONTRACTS: Record<CampaignLaunchPolicyContractId, CampaignLaunchPolicyContract> = {
  MINIMAL_BUSINESS_LAUNCH: {
    id: "MINIMAL_BUSINESS_LAUNCH",
    requiredCategories: BASE_REQUIRED_CATEGORIES,
    optionalCategories: BASE_OPTIONAL_CATEGORIES,
    promotedOptionalCategories: [],
    promotedOptionalCheckKeys: [],
    campaignTypeGuard: "BUSINESS",
    metadata: {
      launchRigor: "minimal",
      evidenceVerbosity: "standard",
      governanceVisibility: "business_simplified",
      defaultOptionalGovernanceCheckKeys: [
        "approved_playbook_version",
        "approved_sequence_preset",
        "approved_offer_readiness",
        "copy_review_status",
        "composer_policy_configured",
        "composer_fallback_ready"
      ]
    }
  },
  GUIDED_BUSINESS_LAUNCH: {
    id: "GUIDED_BUSINESS_LAUNCH",
    requiredCategories: BASE_REQUIRED_CATEGORIES,
    optionalCategories: BASE_OPTIONAL_CATEGORIES,
    promotedOptionalCategories: ["copy_governance"],
    promotedOptionalCheckKeys: ["copy_review_status"],
    campaignTypeGuard: "BUSINESS",
    metadata: {
      launchRigor: "guided",
      evidenceVerbosity: "enhanced",
      governanceVisibility: "business_guided",
      defaultOptionalGovernanceCheckKeys: [
        "approved_playbook_version",
        "approved_sequence_preset",
        "approved_offer_readiness",
        "copy_review_status",
        "composer_policy_configured",
        "composer_fallback_ready"
      ]
    }
  },
  GOVERNED_AGENCY_CLIENT_LAUNCH: {
    id: "GOVERNED_AGENCY_CLIENT_LAUNCH",
    requiredCategories: BASE_REQUIRED_CATEGORIES,
    optionalCategories: BASE_OPTIONAL_CATEGORIES,
    promotedOptionalCategories: [
      "copy_governance",
      "offer_governance",
      "playbook_governance",
      "preset_governance",
      "strategy_governance"
    ],
    promotedOptionalCheckKeys: [
      "copy_review_status",
      "approved_offer_readiness",
      "approved_playbook_version",
      "approved_sequence_preset",
      "composer_policy_configured"
    ],
    campaignTypeGuard: "AGENCY",
    metadata: {
      launchRigor: "governed",
      evidenceVerbosity: "enhanced",
      governanceVisibility: "agency_explicit",
      defaultOptionalGovernanceCheckKeys: [
        "approved_playbook_version",
        "approved_sequence_preset",
        "approved_offer_readiness",
        "copy_review_status",
        "composer_policy_configured",
        "composer_fallback_ready"
      ]
    }
  }
};

function resolveContractId(input: CampaignLaunchPolicyResolverInput): CampaignLaunchPolicyContractId {
  if (input.contractOverride && CAMPAIGN_LAUNCH_POLICY_CONTRACTS[input.contractOverride]) {
    return input.contractOverride;
  }

  const agencyLike =
    input.campaignType === "AGENCY" ||
    input.accountType === "AGENCY" ||
    (typeof input.clientId === "string" && input.clientId.trim().length > 0);

  if (agencyLike) {
    return "GOVERNED_AGENCY_CLIENT_LAUNCH";
  }

  const guidedBusiness = input.compositionPolicy === "LLM_BOUNDED" || input.compositionPolicy === "LLM_PREMIUM";
  if (guidedBusiness) {
    return "GUIDED_BUSINESS_LAUNCH";
  }

  return "MINIMAL_BUSINESS_LAUNCH";
}

export function resolveCampaignLaunchPolicyContract(
  input: CampaignLaunchPolicyResolverInput
): CampaignLaunchPolicyResolution {
  const contractId = resolveContractId(input);
  const contract = CAMPAIGN_LAUNCH_POLICY_CONTRACTS[contractId];

  return {
    contract,
    promotedOptionalCategories: contract.promotedOptionalCategories,
    promotedOptionalCheckKeys: contract.promotedOptionalCheckKeys,
    requiredCategories: contract.requiredCategories,
    optionalCategories: contract.optionalCategories
  };
}

function isPromotedByPolicy(check: LaunchCheckEvaluation, resolution: CampaignLaunchPolicyResolution): boolean {
  return (
    resolution.promotedOptionalCheckKeys.includes(check.key) ||
    resolution.promotedOptionalCategories.includes(check.category)
  );
}

export function applyCampaignLaunchPolicyToChecks(
  checks: LaunchCheckEvaluation[],
  resolution: CampaignLaunchPolicyResolution
): LaunchCheckEvaluation[] {
  return checks.map((check) => {
    const promoted = check.tier === "OPTIONAL" && isPromotedByPolicy(check, resolution);
    const tier: LaunchCheckTier = promoted ? "REQUIRED" : check.tier;
    return {
      ...check,
      tier
    };
  });
}

