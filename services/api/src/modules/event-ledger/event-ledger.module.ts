import { Global, Module } from "@nestjs/common";
import { EventLedgerController } from "./event-ledger.controller";
import { EventLedgerService } from "./event-ledger.service";

@Global()
@Module({
  controllers: [EventLedgerController],
  providers: [EventLedgerService],
  exports: [EventLedgerService]
})
export class EventLedgerModule {}
