import { BadRequestException, Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import {
  LlmAssistAdapter,
  type AccountLlmAssistInput,
  type ContactLlmAssistInput,
  type LlmAssistOutput
} from "./llm-assist.adapter";
import { LlmAssistPromptBuilder } from "../llm-assist-prompt-builder";
import { LlmAssistOutputMapper } from "../llm-assist-output-mapper";
import { LlmProviderConfigService } from "../llm-provider-config.service";
import { OpenAiClientFactory } from "../openai-client.factory";

const ACCOUNT_ASSIST_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["fitScore", "summary", "notes", "evidence", "uncertainty"],
  properties: {
    fitScore: { type: "number", minimum: 0, maximum: 1 },
    summary: { type: "string", maxLength: 1200 },
    notes: {
      type: "array",
      items: { type: "string", maxLength: 280 },
      maxItems: 10
    },
    evidence: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["claim", "sourceType", "sourceRef"],
        properties: {
          claim: { type: "string", maxLength: 280 },
          sourceType: {
            type: "string",
            enum: ["crm", "import", "website", "registry", "operator_note", "unknown"]
          },
          sourceRef: { type: "string", maxLength: 280 }
        }
      },
      maxItems: 12
    },
    uncertainty: {
      type: "object",
      additionalProperties: false,
      required: ["level", "reasons"],
      properties: {
        level: { type: "string", enum: ["LOW", "MEDIUM", "HIGH"] },
        reasons: {
          type: "array",
          items: { type: "string", maxLength: 200 },
          maxItems: 8
        }
      }
    }
  }
} as const;

const CONTACT_ASSIST_SCHEMA = {
  ...ACCOUNT_ASSIST_SCHEMA,
  required: ["roleClassification", "fitScore", "summary", "notes", "evidence", "uncertainty"],
  properties: {
    ...ACCOUNT_ASSIST_SCHEMA.properties,
    roleClassification: { type: "string", maxLength: 120 }
  }
} as const;

@Injectable()
export class OpenAiLlmAssistAdapter extends LlmAssistAdapter {
  readonly adapterName = "openai_llm_assist";

  constructor(
    private readonly providerConfig: LlmProviderConfigService,
    private readonly openAiClientFactory: OpenAiClientFactory,
    private readonly promptBuilder: LlmAssistPromptBuilder,
    private readonly outputMapper: LlmAssistOutputMapper
  ) {
    super();
  }

  async runAccountAssist(input: AccountLlmAssistInput): Promise<LlmAssistOutput> {
    const modelAlias = this.providerConfig.modelAlias;
    const modelResolved = this.providerConfig.resolveModel();
    const lane = this.providerConfig.laneDefinitions.assist;
    const clientRequestId = randomUUID();
    const startedAt = Date.now();
    const client = this.openAiClientFactory.create(this.providerConfig);

    if (!client) {
      throw new BadRequestException("llm_live_provider_not_configured");
    }

    const response = await client.responses.create({
      model: modelResolved,
      reasoning: { effort: this.providerConfig.reasoningEffort },
      max_output_tokens: this.providerConfig.maxOutputTokens,
      store: this.providerConfig.storeResponses,
      prompt_cache_key: this.providerConfig.promptCacheKey,
      text: {
        format: {
          type: "json_schema",
          name: "ingestion_llm_assist_account_v1",
          strict: true,
          schema: ACCOUNT_ASSIST_SCHEMA
        }
      },
      input: [
        {
          role: "developer",
          content: this.promptBuilder.buildDeveloperInstructions("account")
        },
        {
          role: "user",
          content: JSON.stringify(this.promptBuilder.buildAccountPromptPayload(input))
        }
      ]
    } as never);

    const parsed = this.readParsedObject(response);
    return this.outputMapper.mapAccountFromJson({
      parsed,
      modelAlias,
      modelResolved,
      providerMetadata: {
        provider: "openai",
        lane,
        domain: "assist_research_ingestion",
        mode: this.providerConfig.mode,
        responseId: this.readResponseId(response),
        clientRequestId,
        promptVersion: this.providerConfig.promptCacheKey ?? "ingestion-llm-assist-v1",
        runtimeContractVersion: "ingestion-llm-assist-v1",
        ...(this.providerConfig.routingLogEffectiveModel ? { effectiveModel: modelResolved } : {}),
        latencyMs: Date.now() - startedAt,
        ...this.readUsage(response)
      }
    });
  }

  async runContactAssist(input: ContactLlmAssistInput): Promise<LlmAssistOutput> {
    const modelAlias = this.providerConfig.modelAlias;
    const modelResolved = this.providerConfig.resolveModel();
    const lane = this.providerConfig.laneDefinitions.assist;
    const clientRequestId = randomUUID();
    const startedAt = Date.now();
    const client = this.openAiClientFactory.create(this.providerConfig);

    if (!client) {
      throw new BadRequestException("llm_live_provider_not_configured");
    }

    const response = await client.responses.create({
      model: modelResolved,
      reasoning: { effort: this.providerConfig.reasoningEffort },
      max_output_tokens: this.providerConfig.maxOutputTokens,
      store: this.providerConfig.storeResponses,
      prompt_cache_key: this.providerConfig.promptCacheKey,
      text: {
        format: {
          type: "json_schema",
          name: "ingestion_llm_assist_contact_v1",
          strict: true,
          schema: CONTACT_ASSIST_SCHEMA
        }
      },
      input: [
        {
          role: "developer",
          content: this.promptBuilder.buildDeveloperInstructions("contact")
        },
        {
          role: "user",
          content: JSON.stringify(this.promptBuilder.buildContactPromptPayload(input))
        }
      ]
    } as never);

    const parsed = this.readParsedObject(response);
    return this.outputMapper.mapContactFromJson({
      parsed,
      modelAlias,
      modelResolved,
      providerMetadata: {
        provider: "openai",
        lane,
        domain: "assist_research_ingestion",
        mode: this.providerConfig.mode,
        responseId: this.readResponseId(response),
        clientRequestId,
        promptVersion: this.providerConfig.promptCacheKey ?? "ingestion-llm-assist-v1",
        runtimeContractVersion: "ingestion-llm-assist-v1",
        ...(this.providerConfig.routingLogEffectiveModel ? { effectiveModel: modelResolved } : {}),
        latencyMs: Date.now() - startedAt,
        ...this.readUsage(response)
      }
    });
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
          throw new BadRequestException("invalid_llm_output_schema");
        }
      }
    }

    throw new BadRequestException("invalid_llm_output_schema");
  }

  private readString(value: unknown): string | undefined {
    return typeof value === "string" && value.trim().length > 0 ? value : undefined;
  }

  private readResponseId(response: unknown): string | undefined {
    if (!response || typeof response !== "object") {
      return undefined;
    }
    return this.readString((response as { id?: unknown }).id);
  }

  private readUsage(response: unknown): Record<string, number> {
    if (!response || typeof response !== "object") {
      return {};
    }

    const usage = (response as Record<string, unknown>).usage;
    if (!usage || typeof usage !== "object" || Array.isArray(usage)) {
      return {};
    }

    const record = usage as Record<string, unknown>;
    const details =
      record.input_tokens_details && typeof record.input_tokens_details === "object"
        ? (record.input_tokens_details as Record<string, unknown>)
        : undefined;
    const outputDetails =
      record.output_tokens_details && typeof record.output_tokens_details === "object"
        ? (record.output_tokens_details as Record<string, unknown>)
        : undefined;

    const numeric = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);

    return {
      inputTokens: numeric(record.input_tokens),
      cachedInputTokens: numeric(details?.cached_tokens),
      outputTokens: numeric(record.output_tokens),
      reasoningTokens: numeric(outputDetails?.reasoning_tokens),
      totalTokens: numeric(record.total_tokens)
    };
  }
}

