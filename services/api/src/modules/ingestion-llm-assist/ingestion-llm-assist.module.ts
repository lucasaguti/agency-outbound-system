import { Module } from "@nestjs/common";
import { EventLedgerModule } from "../event-ledger/event-ledger.module";
import { IngestionLlmAssistController } from "./ingestion-llm-assist.controller";
import { IngestionLlmAssistService } from "./ingestion-llm-assist.service";
import { MockLlmAssistAdapter } from "./adapters/mock-llm-assist.adapter";
import { LlmAssistGuardrailPolicy } from "./policies/llm-assist-guardrail.policy";
import { RequiredFieldSupportPolicy } from "./policies/required-field-support.policy";

@Module({
  imports: [EventLedgerModule],
  controllers: [IngestionLlmAssistController],
  providers: [
    IngestionLlmAssistService,
    MockLlmAssistAdapter,
    RequiredFieldSupportPolicy,
    LlmAssistGuardrailPolicy
  ],
  exports: [IngestionLlmAssistService]
})
export class IngestionLlmAssistModule {}

