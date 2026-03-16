import { Module } from "@nestjs/common";
import { SuppressionsModule } from "../suppressions/suppressions.module";
import { DedupeService } from "./dedupe.service";

@Module({
  imports: [SuppressionsModule],
  providers: [DedupeService],
  exports: [DedupeService]
})
export class DedupeModule {}

