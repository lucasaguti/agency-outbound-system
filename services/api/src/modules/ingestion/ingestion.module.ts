import { Module } from "@nestjs/common";
import { DedupeModule } from "../dedupe/dedupe.module";
import { CandidateResearchOrchestrationService } from "./candidate-research-orchestration.service";
import { IngestionController } from "./ingestion.controller";
import { IngestionResearchController } from "./ingestion-research.controller";
import { IngestionService } from "./ingestion.service";
import { MockPrimaryAccountSourceAdapter } from "./adapters/mock-primary-account-source.adapter";
import { MockSecondaryValidationAdapter } from "./adapters/mock-secondary-validation.adapter";
import { AccountCanonicalizationPolicy } from "./policies/account-canonicalization.policy";
import { AccountIngestionGuardrailsPolicy } from "./policies/account-ingestion-guardrails.policy";

@Module({
  imports: [DedupeModule],
  controllers: [IngestionController, IngestionResearchController],
  providers: [
    IngestionService,
    CandidateResearchOrchestrationService,
    MockPrimaryAccountSourceAdapter,
    MockSecondaryValidationAdapter,
    AccountCanonicalizationPolicy,
    AccountIngestionGuardrailsPolicy
  ],
  exports: [IngestionService]
})
export class IngestionModule {}

