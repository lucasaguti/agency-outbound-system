import { Module } from "@nestjs/common";
import { DedupeModule } from "../dedupe/dedupe.module";
import { CandidateResearchOrchestrationService } from "./candidate-research-orchestration.service";
import { CanonicalAccountIdentityService } from "./canonical-account-identity.service";
import { CanonicalContactIdentityService } from "./canonical-contact-identity.service";
import { CandidateGeographyVerificationService } from "./candidate-geography-verification.service";
import { CandidateOutboundHandoffService } from "./candidate-outbound-handoff.service";
import { CandidateSendabilityGateService } from "./candidate-sendability-gate.service";
import { IngestionController } from "./ingestion.controller";
import { IngestionResearchController } from "./ingestion-research.controller";
import { IngestionService } from "./ingestion.service";
import { ResearchPromptContractBuilderService } from "./research-prompt-contract-builder.service";
import { ResearchStructuredOutputValidatorService } from "./research-structured-output-validator.service";
import { ResearchEvidenceNormalizationService } from "./research-evidence-normalization.service";
import { ResearchRunDeduplicationService } from "./research-run-deduplication.service";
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
    CanonicalAccountIdentityService,
    CanonicalContactIdentityService,
    CandidateGeographyVerificationService,
    CandidateSendabilityGateService,
    CandidateOutboundHandoffService,
    ResearchPromptContractBuilderService,
    ResearchStructuredOutputValidatorService,
    ResearchEvidenceNormalizationService,
    ResearchRunDeduplicationService,
    MockPrimaryAccountSourceAdapter,
    MockSecondaryValidationAdapter,
    AccountCanonicalizationPolicy,
    AccountIngestionGuardrailsPolicy
  ],
  exports: [IngestionService]
})
export class IngestionModule {}

