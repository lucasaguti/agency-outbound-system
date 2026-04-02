import { Module } from "@nestjs/common";
import { CandidateCompositionService } from "./candidate-composition.service";
import { CompositionArtifactService } from "./composition-artifact.service";
import { CompositionContextResolverService } from "./composition-context-resolver.service";
import { CompositionPolicyService } from "./composition-policy.service";
import { CompositionSafeguardService } from "./composition-safeguard.service";
import { OutboundCompositionController } from "./outbound-composition.controller";
import { OutboundCompositionService } from "./outbound-composition.service";
import { TemplateResolutionService } from "./template-resolution.service";

@Module({
  controllers: [OutboundCompositionController],
  providers: [
    OutboundCompositionService,
    CompositionContextResolverService,
    TemplateResolutionService,
    CandidateCompositionService,
    CompositionSafeguardService,
    CompositionArtifactService,
    CompositionPolicyService
  ],
  exports: [OutboundCompositionService]
})
export class OutboundCompositionModule {}

