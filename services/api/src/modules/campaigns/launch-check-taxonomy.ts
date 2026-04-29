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

export interface LaunchCheckDefinition {
  key: string;
  label: string;
  tier: LaunchCheckTier;
  category: LaunchCheckCategory;
}

export interface LaunchCheckEvaluation {
  key: string;
  label: string;
  tier: LaunchCheckTier;
  category: LaunchCheckCategory;
  lane?: "canonical" | "candidate";
  laneMode?: "CANONICAL_ONLY" | "CANDIDATE_ONLY" | "CANONICAL_OR_CANDIDATE";
  laneSource?: string;
  passed: boolean;
  message: string;
  details: string;
  reasonCodes?: string[];
}

export interface LaunchCheckTaxonomyGroup {
  category: LaunchCheckCategory;
  tier: LaunchCheckTier;
  total: number;
  passed: number;
  failed: number;
  checks: LaunchCheckEvaluation[];
}

export interface LaunchCheckTaxonomyEnvelope {
  version: "launch-check-taxonomy.v1.5-foundation";
  requiredPassed: boolean;
  optionalPassed: boolean;
  groups: LaunchCheckTaxonomyGroup[];
  checks: LaunchCheckEvaluation[];
}

export const LAUNCH_CHECK_DUAL_OUTPUT_BRIDGE_CONTRACT = {
  id: "launch-check-dual-output-migration-bridge.v1.5",
  canonicalSource: "grouped_taxonomy_envelope",
  compatibilityOutput: "legacy_flat_checks",
  preferredInterpretationPath: "grouped_required_optional_taxonomy",
  deprecationWindow: {
    phase: "controlled_rollout_compatibility_window",
    legacyOutputRetained: true,
    compatibilityViewsFallbackOnly: true
  },
  adapterExitCriteria: {
    groupedReadinessPresentAcrossSupportedConsumers: true,
    lifecycleCompatibilityVerifiedAgainstGroupedSemantics: true,
    operatorAdminGuidanceNotFlatCheckFirst: true,
    verifierAndRuntimeValidationGatesPassing: true,
    noCriticalSurfaceRequiresLegacyOnlyInterpretation: true
  },
  stabilityGuarantees: {
    groupedEnvelopePresent: true,
    legacyChecksPresent: true,
    requiredPassedAuthoritative: true,
    legacyFailureReferencesAvailable: true,
    traceabilityBetweenFlatAndGrouped: true
  }
} as const;

const DEFAULT_DEFINITION: LaunchCheckDefinition = {
  key: "unknown",
  label: "Unknown launch check",
  tier: "OPTIONAL",
  category: "optimization_signals"
};

export const LAUNCH_CHECK_DEFINITIONS: Record<string, LaunchCheckDefinition> = {
  contacts_available_via_allowed_source: {
    key: "contacts_available_via_allowed_source",
    label: "Contacts available via allowed source",
    tier: "REQUIRED",
    category: "lead_readiness"
  },
  lead_provenance_complete: {
    key: "lead_provenance_complete",
    label: "Lead provenance complete",
    tier: "REQUIRED",
    category: "lead_readiness"
  },
  lead_sendability_threshold_met: {
    key: "lead_sendability_threshold_met",
    label: "Lead sendability threshold met",
    tier: "REQUIRED",
    category: "lead_readiness"
  },
  lead_quality_threshold_met: {
    key: "lead_quality_threshold_met",
    label: "Lead quality threshold met",
    tier: "REQUIRED",
    category: "lead_readiness"
  },
  lead_suppression_duplicate_checks_passed: {
    key: "lead_suppression_duplicate_checks_passed",
    label: "Suppression and duplicate checks passed",
    tier: "REQUIRED",
    category: "lead_readiness"
  },
  candidate_provenance_complete: {
    key: "candidate_provenance_complete",
    label: "Candidate provenance complete",
    tier: "REQUIRED",
    category: "lead_readiness"
  },
  candidate_sendability_threshold_met: {
    key: "candidate_sendability_threshold_met",
    label: "Candidate sendability threshold met",
    tier: "REQUIRED",
    category: "lead_readiness"
  },
  candidate_quality_threshold_met: {
    key: "candidate_quality_threshold_met",
    label: "Candidate quality threshold met",
    tier: "REQUIRED",
    category: "lead_readiness"
  },
  candidate_suppression_duplicate_checks_passed: {
    key: "candidate_suppression_duplicate_checks_passed",
    label: "Candidate suppression and duplicate checks passed",
    tier: "REQUIRED",
    category: "lead_readiness"
  },
  candidate_handoff_readiness_complete: {
    key: "candidate_handoff_readiness_complete",
    label: "Candidate handoff readiness complete",
    tier: "REQUIRED",
    category: "lead_readiness"
  },
  lead_materialization_complete: {
    key: "lead_materialization_complete",
    label: "Lead materialization complete",
    tier: "REQUIRED",
    category: "lead_readiness"
  },
  approved_offer_readiness: {
    key: "approved_offer_readiness",
    label: "Offer readiness approved",
    tier: "OPTIONAL",
    category: "offer_governance"
  },
  approved_playbook_version: {
    key: "approved_playbook_version",
    label: "Playbook version approved",
    tier: "OPTIONAL",
    category: "playbook_governance"
  },
  approved_sequence_preset: {
    key: "approved_sequence_preset",
    label: "Sequence preset approved",
    tier: "OPTIONAL",
    category: "preset_governance"
  },
  sending_identity_ready: {
    key: "sending_identity_ready",
    label: "Sending identity ready",
    tier: "REQUIRED",
    category: "delivery_readiness"
  },
  copy_review_status: {
    key: "copy_review_status",
    label: "Copy review status valid",
    tier: "OPTIONAL",
    category: "copy_governance"
  },
  client_profile_send_controls: {
    key: "client_profile_send_controls",
    label: "Client profile send controls configured",
    tier: "REQUIRED",
    category: "launch_authority_readiness"
  },
  downstream_execution_continuity_ready: {
    key: "downstream_execution_continuity_ready",
    label: "Downstream execution continuity ready",
    tier: "REQUIRED",
    category: "launch_authority_readiness"
  },
  composer_policy_configured: {
    key: "composer_policy_configured",
    label: "Composer policy configured",
    tier: "OPTIONAL",
    category: "strategy_governance"
  },
  composer_template_resolution: {
    key: "composer_template_resolution",
    label: "Composer template resolution ready",
    tier: "REQUIRED",
    category: "message_readiness"
  },
  composer_provider_ready: {
    key: "composer_provider_ready",
    label: "Composer provider ready",
    tier: "REQUIRED",
    category: "delivery_readiness"
  },
  composer_fallback_ready: {
    key: "composer_fallback_ready",
    label: "Composer fallback readiness",
    tier: "OPTIONAL",
    category: "optimization_signals"
  },
  candidate_identification_run_recent: {
    key: "candidate_identification_run_recent",
    label: "Recent candidate-identification run available",
    tier: "OPTIONAL",
    category: "optimization_signals"
  }
};

export function resolveLaunchCheckDefinition(key: string): LaunchCheckDefinition {
  return LAUNCH_CHECK_DEFINITIONS[key] ?? {
    ...DEFAULT_DEFINITION,
    key,
    label: key
  };
}

export function toLaunchCheckEvaluation(input: {
  key: string;
  passed: boolean;
  details: string;
  reasonCodes?: string[];
  lane?: "canonical" | "candidate";
  laneMode?: "CANONICAL_ONLY" | "CANDIDATE_ONLY" | "CANONICAL_OR_CANDIDATE";
  laneSource?: string;
}): LaunchCheckEvaluation {
  const definition = resolveLaunchCheckDefinition(input.key);
  return {
    key: input.key,
    label: definition.label,
    tier: definition.tier,
    category: definition.category,
    ...(input.lane ? { lane: input.lane } : {}),
    ...(input.laneMode ? { laneMode: input.laneMode } : {}),
    ...(input.laneSource ? { laneSource: input.laneSource } : {}),
    passed: input.passed,
    message: input.details,
    details: input.details,
    ...(Array.isArray(input.reasonCodes) ? { reasonCodes: input.reasonCodes } : {})
  };
}

export function buildLaunchCheckTaxonomyEnvelope(checks: LaunchCheckEvaluation[]): LaunchCheckTaxonomyEnvelope {
  const groupsMap = new Map<string, LaunchCheckTaxonomyGroup>();

  checks.forEach((check) => {
    const groupKey = `${check.tier}:${check.category}`;
    const existing = groupsMap.get(groupKey);

    if (existing) {
      existing.checks.push(check);
      existing.total += 1;
      existing.passed += check.passed ? 1 : 0;
      existing.failed += check.passed ? 0 : 1;
      return;
    }

    groupsMap.set(groupKey, {
      category: check.category,
      tier: check.tier,
      total: 1,
      passed: check.passed ? 1 : 0,
      failed: check.passed ? 0 : 1,
      checks: [check]
    });
  });

  const groups = [...groupsMap.values()];
  const requiredChecks = checks.filter((check) => check.tier === "REQUIRED");
  const optionalChecks = checks.filter((check) => check.tier === "OPTIONAL");

  return {
    version: "launch-check-taxonomy.v1.5-foundation",
    requiredPassed: requiredChecks.every((check) => check.passed),
    optionalPassed: optionalChecks.every((check) => check.passed),
    groups,
    checks
  };
}

