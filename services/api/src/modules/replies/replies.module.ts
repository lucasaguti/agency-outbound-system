import { Module } from "@nestjs/common";
import { ReplySlaModule } from "../reply-sla/reply-sla.module";
import { RepliesController } from "./replies.controller";
import { RepliesService } from "./replies.service";

@Module({
  imports: [ReplySlaModule],
  controllers: [RepliesController],
  providers: [RepliesService],
  exports: [RepliesService]
})
export class RepliesModule {}
