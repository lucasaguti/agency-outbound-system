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
    CampaignLaunchService
  ]
})
export class CampaignSubstrateModule {}

