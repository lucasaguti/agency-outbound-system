import { Module } from "@nestjs/common";
import { CampaignEconomicsModule } from "../campaign-economics/campaign-economics.module";
import { ReportsController } from "./reports.controller";
import { ReportsService } from "./reports.service";

@Module({
  imports: [CampaignEconomicsModule],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [ReportsService]
})
export class ReportsModule {}
