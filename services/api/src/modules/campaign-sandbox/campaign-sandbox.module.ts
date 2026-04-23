import { Module } from "@nestjs/common";
import { CampaignsModule } from "../campaigns/campaigns.module";
import { CampaignSandboxController } from "./campaign-sandbox.controller";
import { CampaignSandboxService } from "./campaign-sandbox.service";

@Module({
  imports: [CampaignsModule],
  controllers: [CampaignSandboxController],
  providers: [CampaignSandboxService],
  exports: [CampaignSandboxService]
})
export class CampaignSandboxModule {}
