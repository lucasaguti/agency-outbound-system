import { Module } from "@nestjs/common";
import { LeadMaterializationModule } from "../lead-materialization/lead-materialization.module";
import { SystemOperationsModule } from "../system-operations/system-operations.module";
import { CampaignsController } from "./campaigns.controller";
import { CampaignsService } from "./campaigns.service";

@Module({
  imports: [LeadMaterializationModule, SystemOperationsModule],
  controllers: [CampaignsController],
  providers: [CampaignsService],
  exports: [CampaignsService]
})
export class CampaignsModule {}
