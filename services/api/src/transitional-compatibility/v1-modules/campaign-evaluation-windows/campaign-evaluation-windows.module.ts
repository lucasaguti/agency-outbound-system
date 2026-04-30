import { Module } from "@nestjs/common";
import { CampaignEvaluationWindowsController } from "./campaign-evaluation-windows.controller";
import { CampaignEvaluationWindowsService } from "./campaign-evaluation-windows.service";

@Module({
  controllers: [CampaignEvaluationWindowsController],
  providers: [CampaignEvaluationWindowsService],
  exports: [CampaignEvaluationWindowsService]
})
export class CampaignEvaluationWindowsModule {}
