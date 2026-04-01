export const QUEUE_NAMES = {
  SEND_SEQUENCE_STEP: "send-sequence-step",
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
  PROCESS_SEQUENCE_STEP: "process-sequence-step",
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

export interface ProcessLlmAssistExecutionJobData {
  executionId: string;
  candidateType: "ACCOUNT" | "CONTACT";
  candidateId: string;
  enqueuedAt: string;
  correlationId: string;
  useFallback?: boolean;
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
