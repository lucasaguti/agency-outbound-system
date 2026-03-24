import { Module } from "@nestjs/common";
import { SystemOperationsController } from "./system-operations.controller";
import { SystemOperationsService } from "./system-operations.service";

@Module({
  controllers: [SystemOperationsController],
  providers: [SystemOperationsService]
})
export class SystemOperationsModule {}

