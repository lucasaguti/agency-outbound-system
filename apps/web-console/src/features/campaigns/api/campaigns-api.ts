import type { ApiRequest } from "@/lib/api-client";

export type CampaignRecord = Record<string, unknown>;
export type CampaignCheckRecord = Record<string, unknown>;
export type CopyReviewRecord = Record<string, unknown>;
export type CampaignMaterializationSummaryRecord = Record<string, unknown>;

export type LaunchCheckTier = "REQUIRED" | "OPTIONAL";

export type LaunchCheckCategory =
  | "lead_readiness"
  | "message_readiness"
  | "delivery_readiness"
  | "launch_authority_readiness"
  | "strategy_governance"
  | "copy_governance"
  | "playbook_governance"
  | "preset_governance"
  | "offer_governance"
  | "optimization_signals";

export type CampaignLaunchCheckEvaluation = {
  key: string;
  label?: string;
  tier?: LaunchCheckTier;
  category?: LaunchCheckCategory;
  lane?: "canonical" | "candidate";
  laneMode?: "CANONICAL_ONLY" | "CANDIDATE_ONLY" | "CANONICAL_OR_CANDIDATE";
  laneSource?: string;
  passed: boolean;
  details?: string;
  message?: string;
  reasonCodes?: string[];
  promotedFromOptional?: boolean;
};

export type CampaignLaunchCheckGroup = {
  category: LaunchCheckCategory;
  tier: LaunchCheckTier;
  total: number;
  passed: number;
  failed: number;
  checks: CampaignLaunchCheckEvaluation[];
};

export type CampaignLaunchPolicyContract = {
  id: string;
  promotedOptionalCategories: LaunchCheckCategory[];
  promotedOptionalCheckKeys: string[];
  requiredCategories: LaunchCheckCategory[];
  optionalCategories: LaunchCheckCategory[];
  metadata?: {
    launchRigor?: "minimal" | "guided" | "governed";
    evidenceVerbosity?: "standard" | "enhanced";
    governanceVisibility?: "business_simplified" | "business_guided" | "agency_explicit";
    leadReadinessMode?: "CANONICAL_ONLY" | "CANDIDATE_ONLY" | "CANONICAL_OR_CANDIDATE";
    rolloutEligibility?: "default" | "business_opt_in_only";
    visibilityNotes?: string;
    observabilityTags?: string[];
    defaultOptionalGovernanceCheckKeys?: string[];
  };
};

export type CampaignLaunchDualOutputBridgeContract = {
  id: string;
  canonicalSource: string;
  compatibilityOutput: string;
  preferredInterpretationPath?: string;
  deprecationWindow?: {
    phase?: string;
    legacyOutputRetained?: boolean;
    compatibilityViewsFallbackOnly?: boolean;
  };
  adapterExitCriteria?: {
    groupedReadinessPresentAcrossSupportedConsumers?: boolean;
    lifecycleCompatibilityVerifiedAgainstGroupedSemantics?: boolean;
    operatorAdminGuidanceNotFlatCheckFirst?: boolean;
    verifierAndRuntimeValidationGatesPassing?: boolean;
    noCriticalSurfaceRequiresLegacyOnlyInterpretation?: boolean;
  };
  stabilityGuarantees?: Record<string, boolean>;
};

export type CampaignLaunchChecksRecord = CampaignCheckRecord & {
  campaignId: string;
  passed: boolean;
  requiredPassed?: boolean;
  leadReadinessMode?: "CANONICAL_ONLY" | "CANDIDATE_ONLY" | "CANONICAL_OR_CANDIDATE";
  leadReadinessPriority?: "canonical_only" | "candidate_only" | "candidate_first";
  canonicalCheckTreatmentWhenCandidateSelected?: "primary_required_evidence" | "secondary_diagnostics_only";
  // legacy verifier marker: rolloutFlagState?: "disabled" | "enabled_global" | "enabled_allowlist" | "blocked_non_business" | "blocked_allowlist";
  leadReadinessAggregation?: {
    mode?: "CANONICAL_ONLY" | "CANDIDATE_ONLY" | "CANONICAL_OR_CANDIDATE";
    selectedLane?: "canonical" | "candidate" | "none";
    canonicalLanePassed?: boolean;
    candidateLanePassed?: boolean;
  };
  leadReadinessDiagnostics?: {
    selectedLane?: "canonical" | "candidate" | "none";
    canonicalFailuresRetainedForAuditability?: boolean;
    canonicalFailuresWhenCandidateSelected?: Array<{
      key: string;
      details?: string;
      reasonCodes?: string[];
    }>;
  };
  candidateFirstEligible?: boolean;
  rolloutFlagState?:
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
  rolloutObservabilityTags?: string[];
  checks: CampaignLaunchCheckEvaluation[];
  requiredGroups?: CampaignLaunchCheckGroup[];
  optionalGroups?: CampaignLaunchCheckGroup[];
  optionalSummary?: {
    totalGroups: number;
    passedGroups: number;
    failedGroups: number;
    totalChecks: number;
    passedChecks: number;
    failedChecks: number;
  };
  dualOutputBridgeContract?: CampaignLaunchDualOutputBridgeContract;
  policyContract?: CampaignLaunchPolicyContract;
  taxonomy?: {
    version?: string;
    requiredPassed?: boolean;
    optionalPassed?: boolean;
    groups?: CampaignLaunchCheckGroup[];
    checks?: CampaignLaunchCheckEvaluation[];
  };
};

export type CampaignAdvancedOverridesInput = {
  clientProfileId?: string;
  playbookVersionId?: string;
  offerProfileId?: string;
  sequencePresetId?: string;
  templateSet?: Record<string, unknown>;
  primaryTemplateIds?: string[];
};

type CopyReviewStatus = "PASS" | "WARNING" | "FAIL";

type CopyReviewMutationInput = {
  campaignId: string;
  templateId?: string;
  reviewStatus: CopyReviewStatus;
  wordCount?: number;
  subjectLowercaseFlag?: boolean;
  singleIdeaFlag?: boolean;
  questionCtaFlag?: boolean;
  genericOpeningFlag?: boolean;
  multiValuePropFlag?: boolean;
  lengthWarningFlag?: boolean;
  notes?: string;
  reviewedBy?: string;
};

export function createCampaignsApi(request: ApiRequest) {
  return {
    list() {
      return request<CampaignRecord[]>("/campaigns");
    },
    get(campaignId: string) {
      return request<CampaignRecord>(`/campaigns/${campaignId}`);
    },
    create(input: {
      campaignType: "BUSINESS" | "AGENCY";
      clientId?: string;
      clientProfileId?: string;
      playbookVersionId?: string;
      offerProfileId?: string;
      sequencePresetId?: string;
      autoBindDefaults?: boolean;
      advancedOverrides?: CampaignAdvancedOverridesInput;
      campaignName: string;
      icpSummary: string;
      handoffType: string;
      personalizationMode?: "MINIMAL" | "LIGHT" | "DEEP";
      icpDefinition?: Record<string, unknown>;
      geographyScope?: Record<string, unknown>;
      templateSet?: Record<string, unknown>;
      launchHypothesis?: string;
      successMetricDefinition?: string;
      dailySendCap?: number;
      minimumEvaluationDays?: number;
      minimumEvaluationSentCount?: number;
    }) {
      return request<CampaignRecord>("/campaigns", { method: "POST", body: input });
    },
    update(
      campaignId: string,
      input: {
        campaignType?: "BUSINESS" | "AGENCY";
        clientId?: string | null;
        autoBindDefaults?: boolean;
        advancedOverrides?: CampaignAdvancedOverridesInput;
      } & Record<string, unknown>
    ) {
      return request<CampaignRecord>(`/campaigns/${campaignId}`, { method: "PATCH", body: input });
    },
    moveToAwaitingLaunchChecks(campaignId: string) {
      return request<CampaignRecord>(`/campaigns/${campaignId}/awaiting-launch-checks`, { method: "POST" });
    },
    runLaunchChecks(campaignId: string) {
      return request<CampaignLaunchChecksRecord>(`/campaigns/${campaignId}/launch-checks`, { method: "POST" });
    },
    materializeLeadsNow(campaignId: string) {
      return request<CampaignMaterializationSummaryRecord>(`/campaigns/${campaignId}/materialize-leads`, {
        method: "POST"
      });
    },
    getMaterializationSummary(campaignId: string) {
      return request<CampaignMaterializationSummaryRecord>(`/campaigns/${campaignId}/materialization-summary`);
    },
    approve(campaignId: string) {
      return request<CampaignRecord>(`/campaigns/${campaignId}/approve`, { method: "POST" });
    },
    activate(campaignId: string) {
      return request<CampaignRecord>(`/campaigns/${campaignId}/activate`, { method: "POST" });
    },
    pause(campaignId: string) {
      return request<CampaignRecord>(`/campaigns/${campaignId}/pause`, { method: "POST" });
    },
    complete(campaignId: string) {
      return request<CampaignRecord>(`/campaigns/${campaignId}/complete`, { method: "POST" });
    },
    overrideProtectedFields(
      campaignId: string,
      input: {
        overrideReason: string;
        reviewedBy?: string;
        primaryTemplateIds?: string[];
        offerProfileId?: string;
        sequencePresetId?: string;
        icpDefinition?: Record<string, unknown>;
        templateSet?: Record<string, unknown>;
      }
    ) {
      return request<CampaignRecord>(`/campaigns/${campaignId}/protected-fields-override`, {
        method: "POST",
        body: input
      });
    },
    listEvaluationWindows() {
      return request<Record<string, unknown>[]>("/campaign-evaluation-windows");
    },
    getEvaluationWindow(campaignId: string) {
      return request<Record<string, unknown>>(`/campaign-evaluation-windows/${campaignId}`);
    },
    listCopyReviews(campaignId?: string) {
      const query = campaignId ? `?campaignId=${encodeURIComponent(campaignId)}` : "";
      return request<CopyReviewRecord[]>(`/campaign-copy-reviews${query}`);
    },
    createCopyReview(input: CopyReviewMutationInput) {
      return request<CopyReviewRecord>("/campaign-copy-reviews", {
        method: "POST",
        body: input
      });
    },
    updateCopyReview(reviewId: string, input: Partial<CopyReviewMutationInput>) {
      return request<CopyReviewRecord>(`/campaign-copy-reviews/${reviewId}`, {
        method: "PATCH",
        body: input
      });
    },
    deleteCopyReview(reviewId: string) {
      return request<CopyReviewRecord>(`/campaign-copy-reviews/${reviewId}`, {
        method: "DELETE"
      });
    }
  };
}

