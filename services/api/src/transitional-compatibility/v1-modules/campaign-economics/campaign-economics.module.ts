import { Module } from "@nestjs/common";
import { CampaignEconomicsController } from "./campaign-economics.controller";
import { CampaignEconomicsService } from "./campaign-economics.service";

@Module({
  controllers: [CampaignEconomicsController],
  providers: [CampaignEconomicsService],
  exports: [CampaignEconomicsService]
})
export class CampaignEconomicsModule {}
