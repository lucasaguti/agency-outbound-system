export const QUEUE_NAMES = {
  SEND_SEQUENCE_STEP: "send-sequence-step",
  OUTBOUND_COMPOSITION: "outbound-composition",
  SENDING_IDENTITY_DNS_VERIFICATION: "sending-identity-dns-verification",
  INGESTION_LLM_ASSIST: "ingestion-llm-assist",
  CANDIDATE_RESEARCH: "candidate-research",
  PROCESS_EVENT_WEBHOOK: "process-event-webhook",
  PROCESS_INBOUND_PARSE: "process-inbound-parse",
  CLASSIFY_REPLY: "classify-reply",
  PAUSE_CAMPAIGN: "pause-campaign",
  GENERATE_WEEKLY_REPORT: "generate-weekly-report",
  DELIVER_TELEGRAM_ALERT: "deliver-telegram-alert",
  RECHECK_SEND_ELIGIBILITY: "recheck-send-eligibility",
  CLEANUP_COOLDOWNS: "cleanup-cooldowns"
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export const JOB_NAMES = {
  ENQUEUE_DAILY_SENDS: "enqueue-daily-sends",
  ENQUEUE_DUE_SEQUENCE_STEPS: "enqueue-due-sequence-steps",
  ENQUEUE_SENDING_IDENTITY_DNS_VERIFICATION: "enqueue-sending-identity-dns-verification",
  PROCESS_SENDING_IDENTITY_DNS_VERIFICATION: "process-sending-identity-dns-verification",
  PROCESS_SEQUENCE_STEP: "process-sequence-step",
  PROCESS_OUTBOUND_COMPOSITION: "process-outbound-composition",
  COMPOSE_SEQUENCE_STEP: "compose-sequence-step",
  PROCESS_LLM_ASSIST_EXECUTION: "process-llm-assist-execution",
  RUN_DISCOVERY_RESEARCH: "run-discovery-research",
  RUN_SEED_GUIDED_RESEARCH: "run-seed-guided-research",
  ENQUEUE_WEEKLY_REPORTS: "enqueue-weekly-reports",
  PROCESS_WEEKLY_REPORT_GENERATION: "process-weekly-report-generation",
  REFRESH_CAMPAIGN_STATES: "refresh-campaign-states",
  REACTIVATION_CHECKS: "reactivation-checks"
} as const;

export type JobName = (typeof JOB_NAMES)[keyof typeof JOB_NAMES];

export interface ProcessSequenceStepJobData {
  enrollmentId: string;
  enqueuedAt: string;
  source: "scheduler" | "operator";
  correlationId?: string;
}

export interface EnqueueSendingIdentityDnsVerificationJobData {
  enqueuedAt: string;
  correlationId: string;
  source: "scheduler" | "manual";
  identityIds?: string[];
}

export interface ProcessSendingIdentityDnsVerificationJobData {
  identityId: string;
  enqueuedAt: string;
  correlationId: string;
  source: "scheduler" | "manual";
  idempotencyKey?: string;
  force?: boolean;
}

export interface ProcessLlmAssistExecutionJobData {
  executionId: string;
  candidateType: "ACCOUNT" | "CONTACT";
  candidateId: string;
  enqueuedAt: string;
  correlationId: string;
  useFallback?: boolean;
}

export type OutboundCompositionMode =
  | "DETERMINISTIC_TEMPLATE"
  | "LLM_BOUNDED_PERSONALIZATION"
  | "LLM_HIGH_PERSONALIZATION";

export type OutboundCompositionRunStatus =
  | "QUEUED"
  | "CONTEXT_RESOLVED"
  | "COMPOSED"
  | "VALIDATED"
  | "READY_TO_SEND"
  | "FALLBACK_READY"
  | "REVIEW_REQUIRED"
  | "FAILED";

export type PersonalizationRichnessClass = "R0_MINIMAL" | "R1_LIGHT" | "R2_STANDARD" | "R3_PREMIUM";

export interface ProcessOutboundCompositionJobData {
  sequenceEnrollmentId: string;
  campaignId: string;
  stepNumber: number;
  mode: OutboundCompositionMode;
  compositionFingerprint?: string;
  enqueuedAt: string;
  correlationId?: string;
  forceRerun?: boolean;
}

export interface ComposeSequenceStepJobData {
  sequenceEnrollmentId: string;
  campaignId: string;
  stepNumber: number;
  enqueuedAt: string;
  correlationId?: string;
  forceRerun?: boolean;
}

export interface OutboundComposerOutput {
  subjectRendered: string;
  bodyRendered: string;
  personalizationSummary: string | null;
  factsUsed: string[];
  warnings: string[];
  confidence: number;
  rationale?: string | null;
  citationsUsed?: string[];
  personalizationFieldsUsed?: string[];
  providerMetadata?: {
    provider: "openai" | "deterministic";
    mode: "live" | "mock" | "disabled";
    model: string;
    requestId?: string;
    responseId?: string;
    promptVersion?: string;
    latencyMs?: number;
    tokenUsagePrompt?: number;
    tokenUsageCompletion?: number;
    totalTokens?: number;
    validationStatus?: "valid" | "invalid";
    failureClass?: string | null;
    retryCount?: number;
  };
}

export type CompositionGuardrailOutcome = "PASS" | "WARN" | "BLOCKED";

export type CompositionFallbackAction = "NONE" | "DETERMINISTIC_FALLBACK" | "REVIEW_REQUIRED" | "HARD_FAIL";

export interface CompositionSafeguardResult {
  valid: boolean;
  guardrailOutcome: CompositionGuardrailOutcome;
  reviewRequired: boolean;
  reviewReason: string | null;
  fallbackAction: CompositionFallbackAction;
  fallbackReason: string | null;
  blockedClaims: string[];
  suppressedFacts: string[];
  warnings: string[];
}

export interface RenderedOutboundArtifactView {
  id: string;
  sourceRunId: string;
  subjectRendered: string;
  bodyRendered: string;
  plainTextRendered?: string | null;
  personalizationRichness?: PersonalizationRichnessClass | null;
  guardrailOutcome?: string | null;
  reviewRequired: boolean;
}

export interface OutboundCompositionRunView {
  id: string;
  campaignId: string;
  sequenceEnrollmentId: string;
  contactId: string;
  stepNumber: number;
  compositionMode: OutboundCompositionMode;
  status: OutboundCompositionRunStatus;
  fallbackReason?: string | null;
  factsHash?: string | null;
  renderedArtifactId?: string | null;
}

export interface CompositionContextEnvelope {
  systemContext: {
    runId: string;
    schemaVersion: string;
    promptVersion: string;
    compositionMode: OutboundCompositionMode;
    stepNumber: number;
  };
  campaignContext: {
    campaignId: string;
    campaignName: string;
    personalizationMode: string;
    allowDeterministicFallback: boolean;
    requireHumanReviewForPremium: boolean;
    maxPersonalizationDepth: string | null;
    bannedClaimClasses: string[];
    subjectLengthLimit: number | null;
    bodyLengthLimit: number | null;
    offerProfileId: string;
    offerSummary: string | null;
    templateSet: unknown;
    primaryTemplateIds: string[];
    clientProfileId: string;
    geographyScope: unknown;
    icpSummary: string | null;
  };
  stepContext: {
    sequencePresetId: string;
    stepDefinition: unknown;
    recommendedTemplateTypes: string[];
    waitDays: number;
    selectedTemplateId: string | null;
    selectedTemplateFramework: {
      subjectFramework: string | null;
      bodyFramework: string | null;
      personalizationSupport: unknown;
    } | null;
    resolutionSource:
      | "campaign_primary"
      | "step_recommended"
      | "playbook_approved"
      | "deterministic_fallback"
      | "unresolved";
  };
  sendPolicyContext: {
    allowedSendDays: string[];
    allowedSendWindowStartLocal: string;
    allowedSendWindowEndLocal: string;
    recipientTimezone: string | null;
    throughputPolicy: unknown;
    riskPolicy: unknown;
  };
  candidateContext: {
    contactId: string;
    accountId: string | null;
    canonicalContact: unknown;
    canonicalAccount: unknown;
    verifiedFacts: unknown[];
    inferredFacts: unknown[];
    missingFacts: string[];
    evidenceRefs: unknown[];
    personalizationRichness: PersonalizationRichnessClass;
  };
  safetyContext: {
    requiredFields: string[];
    bannedClaimClasses: string[];
    maxSubjectLength: number;
    maxBodyLength: number;
    fallbackAllowed: boolean;
    reviewRequiredOnFailure: boolean;
  };
  priorInteractionContext: {
    priorMessagesAllowed: boolean;
    priorMessageSummary: string | null;
    threadState: unknown | null;
  };
}

export type CandidateResearchRunMode = "DISCOVERY" | "SEED_GUIDED";

export interface CandidateResearchJobData {
  runId: string;
  mode: CandidateResearchRunMode;
  campaignId?: string;
  seedResearchProfileId?: string;
  enqueuedAt: string;
  correlationId: string;
  attemptNumber: number;
  promptVersion?: string;
  toolPolicyVersion?: string;
}

export type WeeklyReportGenerationSource = "scheduler" | "manual" | "replay";

export interface EnqueueWeeklyReportsJobData {
  triggeredAt: string;
  correlationId: string;
}

export interface ProcessWeeklyReportGenerationJobData {
  clientId: string;
  scope: "CLIENT" | "INTERNAL";
  anchorDate: string;
  timezone?: string;
  generationSource: WeeklyReportGenerationSource;
  correlationId: string;
  retryAttempt: number;
  enqueuedAt: string;
}

export * from "./sequence-engine";
