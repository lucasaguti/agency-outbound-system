export interface AccountLlmAssistInput {
  candidateId: string;
  accountName: string;
  websiteOrDomain?: string | null;
  geography: string;
  accountType: string;
  industrySegment?: string | null;
  sourceProvenance?: Record<string, unknown>;
}

export interface ContactLlmAssistInput {
  candidateId: string;
  firstName: string;
  lastName?: string | null;
  buyerRoleClassification?: string | null;
  email?: string | null;
  location?: string | null;
  sourceProvenance?: Record<string, unknown>;
}

export interface LlmAssistOutput {
  modelName: string;
  fitScore: number;
  summary: string;
  personalizationNotes: string[];
  suggestedRoleClassification?: string;
  evidenceSummary: Record<string, unknown>;
  recommendationFlags: string[];
  providerMetadata?: Record<string, unknown>;
  rawOutcome?: "SUCCESS" | "SCHEMA_FAILURE" | "PROVIDER_ERROR" | "TIMEOUT" | "RATE_LIMIT";
}

export const LLM_ASSIST_ADAPTER_TOKEN = Symbol("LLM_ASSIST_ADAPTER_TOKEN");

export abstract class LlmAssistAdapter {
  abstract readonly adapterName: string;

  abstract runAccountAssist(input: AccountLlmAssistInput): Promise<LlmAssistOutput>;

  abstract runContactAssist(input: ContactLlmAssistInput): Promise<LlmAssistOutput>;
}

