import type { CompositionContextEnvelope, OutboundCompositionMode } from "@repo/contracts";

export type CompositionProviderMode = "live" | "mock" | "disabled";

export type OutboundCompositionFailureClass =
  | "provider_not_configured"
  | "provider_invocation_failed"
  | "provider_mode_disabled"
  | "output_validation_failed";

export class OutboundCompositionLlmError extends Error {
  constructor(
    readonly reasonCode:
      | "llm_provider_not_configured"
      | "llm_provider_invocation_failed"
      | "llm_provider_mode_disabled"
      | "llm_output_validation_failed",
    readonly failureClass: OutboundCompositionFailureClass,
    readonly retryable: boolean,
    readonly details?: string
  ) {
    super(reasonCode);
  }
}

export interface OutboundCompositionPromptBundle {
  promptVersion: string;
  schemaName: string;
  developerInstructions: string;
  userPayload: Record<string, unknown>;
}

export interface OutboundCompositionProviderRequest {
  mode: OutboundCompositionMode;
  envelope: CompositionContextEnvelope;
  prompt: OutboundCompositionPromptBundle;
}

export interface OutboundCompositionProviderResult {
  subject: string;
  body: string;
  rationale?: string;
  citationsUsed: string[];
  personalizationFieldsUsed: string[];
  provider: "openai";
  providerMode: CompositionProviderMode;
  model: string;
  effectiveModel?: string;
  lane?: "COMPOSITION";
  domain?: "outbound_composition";
  requestId: string;
  responseId?: string;
  latencyMs: number;
  tokenUsagePrompt?: number;
  tokenUsageCompletion?: number;
  totalTokens?: number;
  retryCount: number;
}

export interface OutboundCompositionProvider {
  readonly providerName: "openai";
  invoke(input: OutboundCompositionProviderRequest): Promise<OutboundCompositionProviderResult>;
}

