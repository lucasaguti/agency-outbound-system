import { Module } from "@nestjs/common";
import { CandidateCompositionService } from "./candidate-composition.service";
import { CompositionArtifactService } from "./composition-artifact.service";
import { CompositionFactAssemblerService } from "./composition-fact-assembler.service";
import { CompositionContextResolverService } from "./composition-context-resolver.service";
import { CompositionPolicyService } from "./composition-policy.service";
import { CompositionSafeguardService } from "./composition-safeguard.service";
import { DeterministicTemplateComposer } from "./deterministic-template-composer.service";
import { FactUsageGuardService } from "./fact-usage-guard.service";
import { FallbackDecisionService } from "./fallback-decision.service";
import { ClaimPolicyGuardService } from "./claim-policy-guard.service";
import { LlmOutboundComposer } from "./llm-outbound-composer.service";
import { OpenAiOutboundCompositionProvider } from "./openai-outbound-composition-provider.service";
import { OutboundCompositionController } from "./outbound-composition.controller";
import { OutboundCompositionOutputContractService } from "./outbound-composition-output-contract.service";
import { OutboundCompositionApprovalPolicyService } from "./outbound-composition-approval-policy.service";
import { OutboundCompositionPromptBuilder } from "./outbound-composition-prompt-builder.service";
import { OutboundCompositionService } from "./outbound-composition.service";
import { RenderedArtifactValidator } from "./rendered-artifact-validator.service";
import { TemplateResolutionService } from "./template-resolution.service";

@Module({
  controllers: [OutboundCompositionController],
  providers: [
    OutboundCompositionService,
    CompositionContextResolverService,
    CompositionFactAssemblerService,
    TemplateResolutionService,
    CandidateCompositionService,
    DeterministicTemplateComposer,
    LlmOutboundComposer,
    OpenAiOutboundCompositionProvider,
    OutboundCompositionApprovalPolicyService,
    OutboundCompositionPromptBuilder,
    OutboundCompositionOutputContractService,
    RenderedArtifactValidator,
    FactUsageGuardService,
    ClaimPolicyGuardService,
    FallbackDecisionService,
    CompositionSafeguardService,
    CompositionArtifactService,
    CompositionPolicyService
  ],
  exports: [OutboundCompositionService]
})
export class OutboundCompositionModule {}

