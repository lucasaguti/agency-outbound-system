import { Module } from "@nestjs/common";
import { SequenceEnrollmentsController } from "./sequence-enrollments.controller";
import { SequenceEnrollmentsService } from "./sequence-enrollments.service";

@Module({
  controllers: [SequenceEnrollmentsController],
  providers: [SequenceEnrollmentsService],
  exports: [SequenceEnrollmentsService]
})
export class SequenceEnrollmentsModule {}
