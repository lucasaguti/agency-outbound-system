import { Module } from "@nestjs/common";
import { DedupeModule } from "../dedupe/dedupe.module";
import { SequenceEnrollmentsController } from "./sequence-enrollments.controller";
import { SequenceEnrollmentsService } from "./sequence-enrollments.service";

@Module({
  imports: [DedupeModule],
  controllers: [SequenceEnrollmentsController],
  providers: [SequenceEnrollmentsService],
  exports: [SequenceEnrollmentsService]
})
export class SequenceEnrollmentsModule {}
