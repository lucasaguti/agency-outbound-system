import { Module } from "@nestjs/common";
import { CampaignSubstrateCatalogController } from "./controllers/campaign-substrate-catalog.controller";
import { CampaignSubstrateCampaignController } from "./controllers/campaign-substrate-campaign.controller";
import { CampaignSubstrateCatalogService } from "./services/campaign-substrate-catalog.service";
import { CampaignSubstrateCampaignService } from "./services/campaign-substrate-campaign.service";
import { CampaignLaneInputService } from "./services/campaign-lane-input.service";
import { CampaignWorkspaceService } from "./services/campaign-workspace.service";
import { CampaignReadinessService } from "./services/campaign-readiness.service";
import { CampaignReadinessSnapshotService } from "./services/campaign-readiness-snapshot.service";
import { CampaignLaunchAuditService } from "./services/campaign-launch-audit.service";
import { CampaignLaunchService } from "./services/campaign-launch.service";
import { LaneBIdentificationService, SeamOnlyLaneBWebIdentificationProvider } from "./services/lane-b-identification.service";
import { CandidateDedupeService } from "./services/candidate-dedupe.service";
import { CandidatePoolPopulationService } from "./services/candidate-pool-population.service";

@Module({
  controllers: [CampaignSubstrateCatalogController, CampaignSubstrateCampaignController],
  providers: [
    CampaignSubstrateCatalogService,
    CampaignSubstrateCampaignService,
    CampaignLaneInputService,
    CampaignWorkspaceService,
    CampaignReadinessService,
    CampaignReadinessSnapshotService,
    CampaignLaunchAuditService,
    CampaignLaunchService,
    SeamOnlyLaneBWebIdentificationProvider,
    LaneBIdentificationService,
    CandidateDedupeService,
    CandidatePoolPopulationService
  ]
})
export class CampaignSubstrateModule {}

