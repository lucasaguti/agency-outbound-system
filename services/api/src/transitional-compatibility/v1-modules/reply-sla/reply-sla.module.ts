import { Module } from "@nestjs/common";
import { NotificationsModule } from "../notifications/notifications.module";
import { ReplySlaController } from "./reply-sla.controller";
import { ReplySlaService } from "./reply-sla.service";

@Module({
  imports: [NotificationsModule],
  controllers: [ReplySlaController],
  providers: [ReplySlaService],
  exports: [ReplySlaService]
})
export class ReplySlaModule {}
