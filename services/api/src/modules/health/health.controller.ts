import { Controller, Get } from "@nestjs/common";
import { Public } from "../../common/decorators/public.decorator";
import { SystemOperationsService } from "../system-operations/system-operations.service";

@Controller("health")
export class HealthController {
  constructor(private readonly systemOperationsService: SystemOperationsService) {}

  @Public()
  @Get()
  async getHealth() {
    return this.systemOperationsService.getPublicHealthSnapshot();
  }
}
