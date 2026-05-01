import { Module } from "@nestjs/common";
import { CampaignSubstrateCatalogController } from "./controllers/campaign-substrate-catalog.controller";
import { CampaignSubstrateCampaignController } from "./controllers/campaign-substrate-campaign.controller";
import { CampaignSubstrateCatalogService } from "./services/campaign-substrate-catalog.service";
import { CampaignSubstrateCampaignService } from "./services/campaign-substrate-campaign.service";

@Module({
  controllers: [CampaignSubstrateCatalogController, CampaignSubstrateCampaignController],
  providers: [CampaignSubstrateCatalogService, CampaignSubstrateCampaignService]
})
export class CampaignSubstrateModule {}

