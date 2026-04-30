import { Module } from "@nestjs/common";
import { CampaignsModule } from "../campaigns/campaigns.module";
import { LeadMaterializationModule } from "../lead-materialization/lead-materialization.module";
import { CampaignSandboxController } from "./campaign-sandbox.controller";
import { CampaignSandboxService } from "./campaign-sandbox.service";

@Module({
  imports: [CampaignsModule, LeadMaterializationModule],
  controllers: [CampaignSandboxController],
  providers: [CampaignSandboxService],
  exports: [CampaignSandboxService]
})
export class CampaignSandboxModule {}
