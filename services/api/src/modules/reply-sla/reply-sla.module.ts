import { Module } from "@nestjs/common";
import { ReplySlaController } from "./reply-sla.controller";
import { ReplySlaService } from "./reply-sla.service";

@Module({
  controllers: [ReplySlaController],
  providers: [ReplySlaService],
  exports: [ReplySlaService]
})
export class ReplySlaModule {}
