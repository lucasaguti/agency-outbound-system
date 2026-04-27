import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import OpenAI from "openai";
import { loadAppEnv } from "@repo/config";
import { evaluateLlmModePolicy } from "../llm-governance/llm-mode-policy";
import type {
  OutboundCompositionProvider,
  OutboundCompositionProviderRequest,
  OutboundCompositionProviderResult
} from "./composition-provider";
import { OutboundCompositionLlmError } from "./composition-provider";

type OutboundCompositionEnvShape = ReturnType<typeof loadAppEnv> & {
  LLM_MODEL_ROUTING_ENABLED: boolean;
  LLM_COMPOSITION_PRIMARY_MODEL: string;
  LLM_COMPOSITION_REASONING_EFFORT: "none" | "low" | "medium" | "high" | "xhigh";
};

const OUTBOUND_COMPOSITION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["subject", "body", "citationsUsed", "personalizationFieldsUsed"],
  properties: {
    subject: { type: "string", minLength: 1, maxLength: 240 },
    body: { type: "string", minLength: 1, maxLength: 8000 },
    rationale: { type: "string", maxLength: 1200 },
    citationsUsed: {
      type: "array",
      items: { type: "string", maxLength: 200 },
      maxItems: 24
    },
    personalizationFieldsUsed: {
      type: "array",
      items: { type: "string", maxLength: 120 },
      maxItems: 24
    }
  }
} as const;

@Injectable()
export class OpenAiOutboundCompositionProvider implements OutboundCompositionProvider {
  readonly providerName = "openai" as const;
  private readonly env = loadAppEnv() as OutboundCompositionEnvShape;
  private readonly compositionLane = "COMPOSITION" as const;

  async invoke(input: OutboundCompositionProviderRequest): Promise<OutboundCompositionProviderResult> {
    const requestId = randomUUID();
    const policy = evaluateLlmModePolicy({
      env: this.env,
      domain: "composition",
      mode: this.env.LLM_MODE
    });

    if (!policy.policyCompliant || !policy.modeAllowed) {
      throw new OutboundCompositionLlmError(
        "llm_provider_mode_disabled",
        "provider_mode_disabled",
        false,
        `composition_mode_policy_violation:${policy.violations.join(",")}`
      );
    }

    if (!this.env.LLM_ENABLED || this.env.LLM_MODE === "disabled") {
      throw new OutboundCompositionLlmError(
        "llm_provider_mode_disabled",
        "provider_mode_disabled",
        false,
        "LLM disabled for outbound composition"
      );
    }

    if (this.env.LLM_MODE === "mock") {
      return this.buildMockResult(input, requestId);
    }

    const apiKey = this.env.LLM_OPENAI_API_KEY?.trim();
    if (!apiKey) {
      throw new OutboundCompositionLlmError(
        "llm_provider_not_configured",
        "provider_not_configured",
        false,
        "Missing LLM_OPENAI_API_KEY"
      );
    }

    const model = this.resolveModel();
    const startedAt = Date.now();

    try {
      const client = new OpenAI({
        apiKey,
        baseURL: this.env.LLM_OPENAI_BASE_URL,
        organization: this.env.LLM_OPENAI_ORGANIZATION_ID?.trim() || undefined,
        project: this.env.LLM_OPENAI_PROJECT_ID?.trim() || undefined,
        timeout: this.env.LLM_OPENAI_TIMEOUT_MS
      });

      const response = await client.responses.create({
        model,
        reasoning: { effort: this.resolveReasoningEffort() },
        max_output_tokens: this.env.LLM_OPENAI_MAX_OUTPUT_TOKENS,
        store: this.env.LLM_OPENAI_STORE,
        prompt_cache_key: input.prompt.promptVersion,
        text: {
          format: {
            type: "json_schema",
            name: input.prompt.schemaName,
            strict: true,
            schema: OUTBOUND_COMPOSITION_SCHEMA
          }
        },
        input: [
          {
            role: "developer",
            content: input.prompt.developerInstructions
          },
          {
            role: "user",
            content: JSON.stringify(input.prompt.userPayload)
          }
        ]
      } as never);

      const parsed = this.readParsedObject(response);
      const usage = this.readUsage(response);

      return {
        subject: this.readRequiredString(parsed.subject, "subject"),
        body: this.readRequiredString(parsed.body, "body"),
        rationale: this.readOptionalString(parsed.rationale),
        citationsUsed: this.readStringArray(parsed.citationsUsed),
        personalizationFieldsUsed: this.readStringArray(parsed.personalizationFieldsUsed),
        provider: "openai",
        providerMode: "live",
        model,
        effectiveModel: model,
        lane: this.compositionLane,
        domain: "outbound_composition",
        requestId,
        responseId: this.readOptionalString((response as unknown as Record<string, unknown>).id),
        latencyMs: Math.max(1, Date.now() - startedAt),
        tokenUsagePrompt: usage.inputTokens,
        tokenUsageCompletion: usage.outputTokens,
        totalTokens: usage.totalTokens,
        retryCount: 0
      };
    } catch (error) {
      throw new OutboundCompositionLlmError(
        "llm_provider_invocation_failed",
        "provider_invocation_failed",
        true,
        error instanceof Error ? error.message : "provider invocation failed"
      );
    }
  }

  private buildMockResult(
    input: OutboundCompositionProviderRequest,
    requestId: string
  ): OutboundCompositionProviderResult {
    const account = this.asRecord(input.envelope.candidateContext.canonicalAccount);
    const contact = this.asRecord(input.envelope.candidateContext.canonicalContact);
    const accountName = this.readOptionalString(account.accountName) ?? "your team";
    const firstName = this.readOptionalString(contact.firstName) ?? "there";

    return {
      subject: `${firstName}, a quick idea for ${accountName}`,
      body: `Hi ${firstName},\n\nBased on your context at ${accountName}, I wanted to share a focused idea that may improve response quality. Open to a short 15-minute call next week?`,
      rationale: "mock_outbound_composition",
      citationsUsed: [],
      personalizationFieldsUsed: ["firstName", "accountName"],
      provider: "openai",
      providerMode: "mock",
      model: this.resolveModel(),
      effectiveModel: this.resolveModel(),
      lane: this.compositionLane,
      domain: "outbound_composition",
      requestId,
      latencyMs: 1,
      retryCount: 0
    };
  }

  private resolveModel(): string {
    const lanePrimary = this.env.LLM_COMPOSITION_PRIMARY_MODEL?.trim();
    if (lanePrimary) {
      return lanePrimary;
    }
    if (this.env.LLM_MODEL_ROUTING_ENABLED) {
      return this.env.LLM_COMPOSITION_PRIMARY_MODEL;
    }
    if (this.env.LLM_OPENAI_USE_SNAPSHOT && this.env.LLM_OPENAI_MODEL_SNAPSHOT?.trim()) {
      return this.env.LLM_OPENAI_MODEL_SNAPSHOT.trim();
    }
    return this.env.LLM_OPENAI_MODEL;
  }

  private resolveReasoningEffort(): "none" | "low" | "medium" | "high" | "xhigh" {
    if (this.env.LLM_MODEL_ROUTING_ENABLED) {
      return this.env.LLM_COMPOSITION_REASONING_EFFORT;
    }
    return this.env.LLM_OPENAI_REASONING_EFFORT;
  }

  private asRecord(value: unknown): Record<string, unknown> {
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  }

  private readParsedObject(response: unknown): Record<string, unknown> {
    if (response && typeof response === "object") {
      const record = response as Record<string, unknown>;

      const outputParsed = record.output_parsed;
      if (outputParsed && typeof outputParsed === "object" && !Array.isArray(outputParsed)) {
        return outputParsed as Record<string, unknown>;
      }

      const outputText = record.output_text;
      if (typeof outputText === "string" && outputText.trim().length > 0) {
        try {
          const parsed = JSON.parse(outputText) as unknown;
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            return parsed as Record<string, unknown>;
          }
        } catch {
          throw new OutboundCompositionLlmError(
            "llm_output_validation_failed",
            "output_validation_failed",
            false,
            "invalid json payload"
          );
        }
      }
    }

    throw new OutboundCompositionLlmError(
      "llm_output_validation_failed",
      "output_validation_failed",
      false,
      "missing parsed object"
    );
  }

  private readRequiredString(value: unknown, field: string): string {
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
    throw new OutboundCompositionLlmError(
      "llm_output_validation_failed",
      "output_validation_failed",
      false,
      `missing_required_field:${field}`
    );
  }

  private readOptionalString(value: unknown): string | undefined {
    return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
  }

  private readStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) {
      return [];
    }
    return value
      .filter((entry): entry is string => typeof entry === "string")
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);
  }

  private readUsage(response: unknown): { inputTokens?: number; outputTokens?: number; totalTokens?: number } {
    if (!response || typeof response !== "object") {
      return {};
    }
    const usage = (response as Record<string, unknown>).usage;
    if (!usage || typeof usage !== "object" || Array.isArray(usage)) {
      return {};
    }
    const record = usage as Record<string, unknown>;
    const numberOrUndefined = (value: unknown) =>
      typeof value === "number" && Number.isFinite(value) ? value : undefined;

    return {
      inputTokens: numberOrUndefined(record.input_tokens),
      outputTokens: numberOrUndefined(record.output_tokens),
      totalTokens: numberOrUndefined(record.total_tokens)
    };
  }
}

