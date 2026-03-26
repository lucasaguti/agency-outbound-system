import { Module } from "@nestjs/common";
import { EventLedgerModule } from "../event-ledger/event-ledger.module";
import { SystemOperationsModule } from "../system-operations/system-operations.module";
import { LlmControlPlaneController } from "./llm-control-plane.controller";
import { LlmControlPlaneService } from "./llm-control-plane.service";

@Module({
  imports: [EventLedgerModule, SystemOperationsModule],
  controllers: [LlmControlPlaneController],
  providers: [LlmControlPlaneService],
  exports: [LlmControlPlaneService]
})
export class LlmControlPlaneModule {}

