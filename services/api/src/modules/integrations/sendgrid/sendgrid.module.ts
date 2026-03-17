import { Module } from "@nestjs/common";
import { PrismaModule } from "../../../infrastructure/prisma/prisma.module";
import { EventLedgerModule } from "../../event-ledger/event-ledger.module";
import { SendGridController } from "./sendgrid.controller";
import { SendGridService } from "./sendgrid.service";

@Module({
  imports: [PrismaModule, EventLedgerModule],
  controllers: [SendGridController],
  providers: [SendGridService],
  exports: [SendGridService]
})
export class SendGridModule {}

