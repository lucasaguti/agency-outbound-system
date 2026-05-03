import { Controller, Get, Param } from "@nestjs/common";
import { CampaignPipelineStatusService } from "../services/campaign-pipeline-status.service";

@Controller("dispatch-jobs")
export class DispatchJobsController {
  constructor(private readonly pipelineStatusService: CampaignPipelineStatusService) {}

  @Get(":id")
  getDispatchJob(@Param("id") id: string) {
    return this.pipelineStatusService.getDispatchJob(id);
  }
}

