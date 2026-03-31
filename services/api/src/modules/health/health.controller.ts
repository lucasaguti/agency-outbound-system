import { Controller, Get } from "@nestjs/common";
import { SystemOperationsService } from "../system-operations/system-operations.service";

@Controller("health")
export class HealthController {
  constructor(private readonly systemOperationsService: SystemOperationsService) {}

  @Get()
  async getHealth() {
    return this.systemOperationsService.getHealthSnapshot();
  }
}
