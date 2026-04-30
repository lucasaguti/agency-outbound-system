import { Module } from "@nestjs/common";
import { PrismaModule } from "../../../infrastructure/prisma/prisma.module";
import { EventLedgerModule } from "../../event-ledger/event-ledger.module";
import { RepliesModule } from "../../replies/replies.module";
import { InboundParseService } from "./inbound-parse/inbound-parse.service";
import { SendGridController } from "./sendgrid.controller";
import { SendGridService } from "./sendgrid.service";

@Module({
  imports: [PrismaModule, EventLedgerModule, RepliesModule],
  controllers: [SendGridController],
  providers: [SendGridService, InboundParseService],
  exports: [SendGridService]
})
export class SendGridModule {}

