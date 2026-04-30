import { Module } from "@nestjs/common";
import { SequencePresetsController } from "./sequence-presets.controller";
import { SequencePresetsService } from "./sequence-presets.service";

@Module({
  controllers: [SequencePresetsController],
  providers: [SequencePresetsService],
  exports: [SequencePresetsService]
})
export class SequencePresetsModule {}

