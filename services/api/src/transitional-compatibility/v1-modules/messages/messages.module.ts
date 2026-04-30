import { Module } from "@nestjs/common";
import { SendGridModule } from "../integrations/sendgrid/sendgrid.module";
import { MessagesController } from "./messages.controller";
import { MessagesService } from "./messages.service";

@Module({
  imports: [SendGridModule],
  controllers: [MessagesController],
  providers: [MessagesService],
  exports: [MessagesService]
})
export class MessagesModule {}
