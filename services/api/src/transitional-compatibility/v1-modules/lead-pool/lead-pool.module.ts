import { Module } from "@nestjs/common";
import { LeadPoolController } from "./lead-pool.controller";
import { LeadPoolService } from "./lead-pool.service";

@Module({
  controllers: [LeadPoolController],
  providers: [LeadPoolService],
  exports: [LeadPoolService]
})
export class LeadPoolModule {}
