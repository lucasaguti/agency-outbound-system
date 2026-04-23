import { Module } from "@nestjs/common";
import { LeadMaterializationService } from "./lead-materialization.service";

@Module({
  providers: [LeadMaterializationService],
  exports: [LeadMaterializationService]
})
export class LeadMaterializationModule {}

