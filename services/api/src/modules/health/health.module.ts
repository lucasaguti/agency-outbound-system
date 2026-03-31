import { Module } from "@nestjs/common";
import { SystemOperationsModule } from "../system-operations/system-operations.module";
import { HealthController } from "./health.controller";

@Module({
  imports: [SystemOperationsModule],
  controllers: [HealthController]
})
export class HealthModule {}
