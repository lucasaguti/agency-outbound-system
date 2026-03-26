import { Module } from "@nestjs/common";
import { EventLedgerModule } from "../event-ledger/event-ledger.module";
import { LlmControlPlaneModule } from "../llm-control-plane/llm-control-plane.module";
import { IngestionLlmAssistController } from "./ingestion-llm-assist.controller";
import { IngestionLlmAssistService } from "./ingestion-llm-assist.service";
import { DisabledLlmAssistAdapter } from "./adapters/disabled-llm-assist.adapter";
import { LLM_ASSIST_ADAPTER_TOKEN } from "./adapters/llm-assist.adapter";
import { MockLlmAssistAdapter } from "./adapters/mock-llm-assist.adapter";
import { OpenAiLlmAssistAdapter } from "./adapters/openai-llm-assist.adapter";
import { LlmAssistOutputMapper } from "./llm-assist-output-mapper";
import { LlmAssistPromptBuilder } from "./llm-assist-prompt-builder";
import { LlmProviderConfigService } from "./llm-provider-config.service";
import { OpenAiClientFactory } from "./openai-client.factory";
import { LlmAssistGuardrailPolicy } from "./policies/llm-assist-guardrail.policy";
import { RequiredFieldSupportPolicy } from "./policies/required-field-support.policy";

@Module({
  imports: [EventLedgerModule, LlmControlPlaneModule],
  controllers: [IngestionLlmAssistController],
  providers: [
    IngestionLlmAssistService,
    LlmProviderConfigService,
    OpenAiClientFactory,
    LlmAssistPromptBuilder,
    LlmAssistOutputMapper,
    MockLlmAssistAdapter,
    OpenAiLlmAssistAdapter,
    DisabledLlmAssistAdapter,
    {
      provide: LLM_ASSIST_ADAPTER_TOKEN,
      inject: [LlmProviderConfigService, MockLlmAssistAdapter, OpenAiLlmAssistAdapter, DisabledLlmAssistAdapter],
      useFactory: (
        config: LlmProviderConfigService,
        mockAdapter: MockLlmAssistAdapter,
        openAiAdapter: OpenAiLlmAssistAdapter,
        disabledAdapter: DisabledLlmAssistAdapter
      ) => {
        if (!config.enabled || config.mode === "disabled") {
          return disabledAdapter;
        }
        if (config.mode === "live") {
          return openAiAdapter;
        }
        return mockAdapter;
      }
    },
    RequiredFieldSupportPolicy,
    LlmAssistGuardrailPolicy
  ],
  exports: [IngestionLlmAssistService]
})
export class IngestionLlmAssistModule {}

