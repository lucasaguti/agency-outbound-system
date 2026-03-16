import { Module } from "@nestjs/common";
import { SendingIdentitiesController } from "./sending-identities.controller";
import { SendingIdentitiesService } from "./sending-identities.service";

@Module({
  controllers: [SendingIdentitiesController],
  providers: [SendingIdentitiesService],
  exports: [SendingIdentitiesService]
})
export class SendingIdentitiesModule {}
