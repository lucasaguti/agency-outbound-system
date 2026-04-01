import { Module } from "@nestjs/common";
import { DedupeModule } from "../dedupe/dedupe.module";
import { CandidateResearchOrchestrationService } from "./candidate-research-orchestration.service";
import { CanonicalAccountIdentityService } from "./canonical-account-identity.service";
import { CanonicalContactIdentityService } from "./canonical-contact-identity.service";
import { IngestionController } from "./ingestion.controller";
import { IngestionResearchController } from "./ingestion-research.controller";
import { IngestionService } from "./ingestion.service";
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

