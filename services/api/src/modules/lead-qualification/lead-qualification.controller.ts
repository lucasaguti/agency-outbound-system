import { Body, Controller, Get, Param, Patch, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateLeadQualificationDto } from "./dto/create-lead-qualification.dto";
import { ReviewLeadQualificationDto } from "./dto/review-lead-qualification.dto";
import { LeadQualificationService } from "./lead-qualification.service";

@TenantScoped()
@PrincipalTypes("operator", "client")
@Controller("lead-qualification")
export class LeadQualificationController {
  constructor(private readonly leadQualificationService: LeadQualificationService) {}

  @Get()
  listQualificationRecords() {
    return this.leadQualificationService.listQualificationRecords();
  }

  @Get(":recordId")
  getQualificationRecord(@Param("recordId") recordId: string) {
    return this.leadQualificationService.getQualificationRecord(recordId);
  }

  @Post("evaluate")
  evaluateLead(@Body() dto: CreateLeadQualificationDto, @RequestContext() context: TenantRequestContext) {
    return this.leadQualificationService.evaluateLead(dto, context);
  }

  @Get("review-queue/list")
  getReviewQueue() {
    return this.leadQualificationService.getReviewQueue();
  }

  @Patch(":recordId/review")
  reviewQualification(
    @Param("recordId") recordId: string,
    @Body() dto: ReviewLeadQualificationDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.leadQualificationService.reviewQualification(recordId, dto, context);
  }
}
