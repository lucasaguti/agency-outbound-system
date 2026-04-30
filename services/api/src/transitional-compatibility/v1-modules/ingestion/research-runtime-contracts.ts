export type ResearchMode = "DISCOVERY" | "SEED_GUIDED";

export interface SystemContext {
  runId: string;
  campaignId?: string;
  researchMode: ResearchMode;
  promptVersion: string;
  geoVerificationPromptVersion: string;
  provider: string;
  modelName: string;
  toolPolicyVersion: string;
  outputSchemaVersion: string;
  confidenceSchemaVersion: string;
  maxFetches: number;
  maxSearchQueries: number;
}

export interface CampaignContext {
  clientId: string;
  campaignId?: string;
  icpDefinition?: Record<string, unknown>;
  geographyScope?: Record<string, unknown>;
  offerSummary?: string;
  targetRoles: string[];
  personalizationMode?: string;
  geographyStrictness: "LOW" | "MEDIUM" | "HIGH";
}

export interface DiscoveryLaneContext {
  discoveryAnchorType?: string;
  searchStartingTerms: string[];
  minimumEvidenceCount: number;
  namedPersonRequired: boolean;
}

export interface SeedGuidedLaneContext {
  seedProfileId?: string;
  seedSourceType?: string;
  seedBusinessName?: string;
  seedDomain?: string;
}

export interface ProfileConstructionContext {
  requiredAccountFields: string[];
  requiredContactFields: string[];
  requiredEvidenceMappings: string[];
  allowNamedPerson: boolean;
  allowGenericInboxFallback: boolean;
}

export interface SafetyContext {
  requiredSendCriticalFields: string[];
  provenanceRequired: boolean;
  suppressionCheckRequired: boolean;
  qualificationRequired: boolean;
  geographyScoreThreshold: number;
  reviewRequiredIfGeoBelowThreshold: boolean;
  reviewRequiredIfConflictingEvidence: boolean;
  llmAssistOnly: true;
}

export interface HistoryContext {
  canonicalAccountId?: string;
  canonicalContactIds?: string[];
  priorRunIds?: string[];
  previousGeoScore?: number;
  previousBlockReasons?: string[];
}

export interface ResearchRuntimeContract {
  systemContext: SystemContext;
  campaignContext: CampaignContext;
  laneContext: DiscoveryLaneContext | SeedGuidedLaneContext;
  profileConstructionContext: ProfileConstructionContext;
  safetyContext: SafetyContext;
  historyContext: HistoryContext;
}

export interface StructuredResearchOutput {
  accountHypothesis: Record<string, unknown>;
  contactHypotheses: Array<Record<string, unknown>>;
  geographyAssessment: Record<string, unknown>;
  evidence: Array<Record<string, unknown>>;
  gaps: string[];
  conflicts: string[];
  reviewRecommendation: "AUTO_CONTINUE" | "REVIEW_REQUIRED";
}

