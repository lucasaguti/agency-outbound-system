import { Module } from "@nestjs/common";
import { CampaignSandboxController } from "./campaign-sandbox.controller";
import { CampaignSandboxService } from "./campaign-sandbox.service";

@Module({
  controllers: [CampaignSandboxController],
  providers: [CampaignSandboxService],
  exports: [CampaignSandboxService]
})
export class CampaignSandboxModule {}
