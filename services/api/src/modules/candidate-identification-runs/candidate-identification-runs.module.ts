import { Module } from "@nestjs/common";
import { CandidateIdentificationRunsController } from "./candidate-identification-runs.controller";
import { CandidateIdentificationRunsService } from "./candidate-identification-runs.service";

@Module({
  controllers: [CandidateIdentificationRunsController],
  providers: [CandidateIdentificationRunsService],
  exports: [CandidateIdentificationRunsService]
})
export class CandidateIdentificationRunsModule {}

