import type { CampaignCompositionPolicy, CampaignType, TenantAccountType } from "@repo/db";
import type { LaunchCheckCategory, LaunchCheckEvaluation, LaunchCheckTier } from "./launch-check-taxonomy";

export type CampaignLaunchPolicyContractId =
  | "MINIMAL_BUSINESS_LAUNCH"
  | "GUIDED_BUSINESS_LAUNCH"
  | "CANDIDATE_FIRST_BUSINESS_LAUNCH"
  | "GOVERNED_AGENCY_CANDIDATE_FIRST_LAUNCH"
  | "GOVERNED_AGENCY_CLIENT_LAUNCH";

export type LeadReadinessMode = "CANONICAL_ONLY" | "CANDIDATE_ONLY" | "CANONICAL_OR_CANDIDATE";

export type LeadReadinessPriority = "candidate_first" | "canonical_first";

export type CanonicalCheckTreatmentWhenCandidateSelected = "optionalize" | "hide_from_required";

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
    leadReadinessMode: LeadReadinessMode;
    leadReadinessPriority: LeadReadinessPriority;
    canonicalCheckTreatmentWhenCandidateSelected: CanonicalCheckTreatmentWhenCandidateSelected;
    rolloutEligibility?: "default" | "business_opt_in_only";
    visibilityNotes?: string;
    observabilityTags?: string[];
  };
}

export interface CampaignLaunchPolicyResolverInput {
  accountType?: TenantAccountType | null;
  campaignType?: CampaignType | null;
  contractOverride?: CampaignLaunchPolicyContractId | null;
  clientId?: string | null;
  tenantId?: string | null;
  compositionPolicy?: CampaignCompositionPolicy | null;
  candidateFirstBusinessLaunchEnabled?: boolean;
  candidateFirstBusinessTenantAllowlist?: string[];
  candidateFirstBusinessClientAllowlist?: string[];
  candidateFirstAgencyLaunchEnabled?: boolean;
  candidateFirstAgencyTenantAllowlist?: string[];
  candidateFirstAgencyClientAllowlist?: string[];
}

export interface CampaignLaunchPolicyResolution {
  contract: CampaignLaunchPolicyContract;
  promotedOptionalCategories: LaunchCheckCategory[];
  promotedOptionalCheckKeys: string[];
  requiredCategories: LaunchCheckCategory[];
  optionalCategories: LaunchCheckCategory[];
  leadReadinessMode: LeadReadinessMode;
  leadReadinessPriority: LeadReadinessPriority;
  canonicalCheckTreatmentWhenCandidateSelected: CanonicalCheckTreatmentWhenCandidateSelected;
  candidateFirstEligible: boolean;
  rolloutFlagState:
    | "disabled"
    | "enabled_global"
    | "enabled_allowlist"
    | "blocked_non_business"
    | "blocked_allowlist"
    | "agency_disabled"
    | "agency_enabled_global"
    | "agency_enabled_allowlist"
    | "agency_blocked_non_agency"
    | "agency_blocked_allowlist";
  observabilityTags: string[];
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
      leadReadinessMode: "CANONICAL_ONLY",
      leadReadinessPriority: "canonical_first",
      canonicalCheckTreatmentWhenCandidateSelected: "optionalize",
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
      leadReadinessMode: "CANONICAL_ONLY",
      leadReadinessPriority: "canonical_first",
      canonicalCheckTreatmentWhenCandidateSelected: "optionalize",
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
  CANDIDATE_FIRST_BUSINESS_LAUNCH: {
    id: "CANDIDATE_FIRST_BUSINESS_LAUNCH",
    requiredCategories: BASE_REQUIRED_CATEGORIES,
    optionalCategories: BASE_OPTIONAL_CATEGORIES,
    promotedOptionalCategories: ["copy_governance"],
    promotedOptionalCheckKeys: ["copy_review_status"],
    campaignTypeGuard: "BUSINESS",
    metadata: {
      launchRigor: "guided",
      evidenceVerbosity: "enhanced",
      governanceVisibility: "business_guided",
      leadReadinessMode: "CANONICAL_OR_CANDIDATE",
      leadReadinessPriority: "candidate_first",
      canonicalCheckTreatmentWhenCandidateSelected: "hide_from_required",
      rolloutEligibility: "business_opt_in_only",
      visibilityNotes: "Candidate-first lane-aware readiness contract for opt-in BUSINESS rollouts only.",
      observabilityTags: ["candidate_first_business", "lane_mode_foundation", "opt_in_rollout"],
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
  GOVERNED_AGENCY_CANDIDATE_FIRST_LAUNCH: {
    id: "GOVERNED_AGENCY_CANDIDATE_FIRST_LAUNCH",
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
      leadReadinessMode: "CANONICAL_OR_CANDIDATE",
      leadReadinessPriority: "candidate_first",
      canonicalCheckTreatmentWhenCandidateSelected: "hide_from_required",
      rolloutEligibility: "default",
      visibilityNotes:
        "Agency candidate-first contract with explicit client-layer governance and stronger lifecycle auditability requirements.",
      observabilityTags: [
        "candidate_first_agency",
        "client_layer_auditability",
        "controlled_rollout",
        "immutable_lifecycle_evidence_required"
      ],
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
      leadReadinessMode: "CANONICAL_ONLY",
      leadReadinessPriority: "canonical_first",
      canonicalCheckTreatmentWhenCandidateSelected: "optionalize",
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

function normalizeAllowlist(values: string[] | undefined): string[] {
  if (!values || values.length === 0) {
    return [];
  }
  return values.map((value) => value.trim()).filter((value) => value.length > 0);
}

function evaluateCandidateFirstEligibility(input: CampaignLaunchPolicyResolverInput): {
  eligible: boolean;
  rolloutFlagState: CampaignLaunchPolicyResolution["rolloutFlagState"];
} {
  const businessScoped = input.campaignType === "BUSINESS" && input.accountType !== "AGENCY";
  if (!businessScoped) {
    return {
      eligible: false,
      rolloutFlagState: "blocked_non_business"
    };
  }

  if (input.candidateFirstBusinessLaunchEnabled !== true) {
    return {
      eligible: false,
      rolloutFlagState: "disabled"
    };
  }

  const tenantAllowlist = normalizeAllowlist(input.candidateFirstBusinessTenantAllowlist);
  const clientAllowlist = normalizeAllowlist(input.candidateFirstBusinessClientAllowlist);
  const hasAnyAllowlist = tenantAllowlist.length > 0 || clientAllowlist.length > 0;

  if (!hasAnyAllowlist) {
    return {
      eligible: true,
      rolloutFlagState: "enabled_global"
    };
  }

  const tenantMatch = Boolean(input.tenantId && tenantAllowlist.includes(input.tenantId));
  const clientMatch = Boolean(input.clientId && clientAllowlist.includes(input.clientId));
  const matched = tenantMatch || clientMatch;

  return {
    eligible: matched,
    rolloutFlagState: matched ? "enabled_allowlist" : "blocked_allowlist"
  };
}

function evaluateCandidateFirstAgencyEligibility(input: CampaignLaunchPolicyResolverInput): {
  eligible: boolean;
  rolloutFlagState: CampaignLaunchPolicyResolution["rolloutFlagState"];
} {
  const agencyScoped = input.campaignType === "AGENCY" || input.accountType === "AGENCY";
  if (!agencyScoped) {
    return {
      eligible: false,
      rolloutFlagState: "agency_blocked_non_agency"
    };
  }

  if (input.candidateFirstAgencyLaunchEnabled !== true) {
    return {
      eligible: false,
      rolloutFlagState: "agency_disabled"
    };
  }

  const tenantAllowlist = normalizeAllowlist(input.candidateFirstAgencyTenantAllowlist);
  const clientAllowlist = normalizeAllowlist(input.candidateFirstAgencyClientAllowlist);
  const hasAnyAllowlist = tenantAllowlist.length > 0 || clientAllowlist.length > 0;

  if (!hasAnyAllowlist) {
    return {
      eligible: true,
      rolloutFlagState: "agency_enabled_global"
    };
  }

  const tenantMatch = Boolean(input.tenantId && tenantAllowlist.includes(input.tenantId));
  const clientMatch = Boolean(input.clientId && clientAllowlist.includes(input.clientId));
  const matched = tenantMatch || clientMatch;

  return {
    eligible: matched,
    rolloutFlagState: matched ? "agency_enabled_allowlist" : "agency_blocked_allowlist"
  };
}

function resolveContractId(input: CampaignLaunchPolicyResolverInput): CampaignLaunchPolicyContractId {
  if (!input.accountType) {
    return "MINIMAL_BUSINESS_LAUNCH";
  }

  const candidateFirstEligibility = evaluateCandidateFirstEligibility(input);
  const candidateFirstAgencyEligibility = evaluateCandidateFirstAgencyEligibility(input);
  const campaignContext = input.campaignType;

  const canApplyOverrideForCampaignContext = (override: CampaignLaunchPolicyContractId): boolean => {
    if (!campaignContext) {
      return true;
    }
    const guard = CAMPAIGN_LAUNCH_POLICY_CONTRACTS[override]?.campaignTypeGuard;
    return !guard || guard === campaignContext;
  };

  if (input.contractOverride && CAMPAIGN_LAUNCH_POLICY_CONTRACTS[input.contractOverride]) {
    if (!canApplyOverrideForCampaignContext(input.contractOverride)) {
      return campaignContext === "AGENCY" ? "GOVERNED_AGENCY_CLIENT_LAUNCH" : "MINIMAL_BUSINESS_LAUNCH";
    }
    if (input.contractOverride === "CANDIDATE_FIRST_BUSINESS_LAUNCH") {
      if (candidateFirstEligibility.eligible) {
        return "CANDIDATE_FIRST_BUSINESS_LAUNCH";
      }
      return input.compositionPolicy === "LLM_BOUNDED" || input.compositionPolicy === "LLM_PREMIUM"
        ? "GUIDED_BUSINESS_LAUNCH"
        : "MINIMAL_BUSINESS_LAUNCH";
    }
    if (input.contractOverride === "GOVERNED_AGENCY_CANDIDATE_FIRST_LAUNCH") {
      if (candidateFirstAgencyEligibility.eligible) {
        return "GOVERNED_AGENCY_CANDIDATE_FIRST_LAUNCH";
      }
      return "GOVERNED_AGENCY_CLIENT_LAUNCH";
    }
    return input.contractOverride;
  }

  // Campaign-context-first routing:
  // 1) campaign context
  // 2) explicit override (validated above)
  // 3) account governance overlay only when campaign context is missing.
  if (campaignContext === "AGENCY") {
    if (candidateFirstAgencyEligibility.eligible) {
      return "GOVERNED_AGENCY_CANDIDATE_FIRST_LAUNCH";
    }
    return "GOVERNED_AGENCY_CLIENT_LAUNCH";
  }

  if (campaignContext === "BUSINESS") {
    if (candidateFirstEligibility.eligible) {
      return "CANDIDATE_FIRST_BUSINESS_LAUNCH";
    }

    const guidedBusiness = input.compositionPolicy === "LLM_BOUNDED" || input.compositionPolicy === "LLM_PREMIUM";
    return guidedBusiness ? "GUIDED_BUSINESS_LAUNCH" : "MINIMAL_BUSINESS_LAUNCH";
  }

  if (input.accountType === "AGENCY") {
    if (candidateFirstAgencyEligibility.eligible) {
      return "GOVERNED_AGENCY_CANDIDATE_FIRST_LAUNCH";
    }
    return "GOVERNED_AGENCY_CLIENT_LAUNCH";
  }

  if (candidateFirstEligibility.eligible) {
    return "CANDIDATE_FIRST_BUSINESS_LAUNCH";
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
  const candidateFirstEligibility = evaluateCandidateFirstEligibility(input);
  const candidateFirstAgencyEligibility = evaluateCandidateFirstAgencyEligibility(input);
  const contractId = resolveContractId(input);
  const contract = CAMPAIGN_LAUNCH_POLICY_CONTRACTS[contractId];
  const effectiveRolloutFlagState =
    contractId === "GOVERNED_AGENCY_CANDIDATE_FIRST_LAUNCH"
      ? candidateFirstAgencyEligibility.rolloutFlagState
      : candidateFirstEligibility.rolloutFlagState;
  const effectiveCandidateFirstEligibility =
    contractId === "GOVERNED_AGENCY_CANDIDATE_FIRST_LAUNCH"
      ? candidateFirstAgencyEligibility.eligible
      : candidateFirstEligibility.eligible;
  const observabilityTags = Array.from(
    new Set([
      ...(contract.metadata.observabilityTags ?? []),
      `policy_contract:${contract.id}`,
      `lead_readiness_mode:${contract.metadata.leadReadinessMode}`,
      `lead_readiness_priority:${contract.metadata.leadReadinessPriority}`,
      `canonical_treatment_when_candidate_selected:${contract.metadata.canonicalCheckTreatmentWhenCandidateSelected}`,
      `rollout_flag_state:${effectiveRolloutFlagState}`,
      `agency_candidate_first_eligible:${String(candidateFirstAgencyEligibility.eligible)}`,
      `business_candidate_first_eligible:${String(candidateFirstEligibility.eligible)}`
    ])
  );

  return {
    contract,
    promotedOptionalCategories: contract.promotedOptionalCategories,
    promotedOptionalCheckKeys: contract.promotedOptionalCheckKeys,
    requiredCategories: contract.requiredCategories,
    optionalCategories: contract.optionalCategories,
    leadReadinessMode: contract.metadata.leadReadinessMode,
    leadReadinessPriority: contract.metadata.leadReadinessPriority,
    canonicalCheckTreatmentWhenCandidateSelected: contract.metadata.canonicalCheckTreatmentWhenCandidateSelected,
    candidateFirstEligible: effectiveCandidateFirstEligibility,
    rolloutFlagState: effectiveRolloutFlagState,
    observabilityTags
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

