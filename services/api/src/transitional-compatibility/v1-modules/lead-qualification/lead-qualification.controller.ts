import { Body, Controller, Get, Param, Patch, Post } from "@nestjs/common";
import { Query } from "@nestjs/common";
import { QualificationResult } from "@repo/db";
import { IsEnum, IsOptional, IsString } from "class-validator";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { TenantScoped } from "../../common/decorators/tenant-scoped.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateLeadQualificationDto } from "./dto/create-lead-qualification.dto";
import { ReviewLeadQualificationDto } from "./dto/review-lead-qualification.dto";
import { LeadQualificationService } from "./lead-qualification.service";

class ListLeadQualificationQueryDto {
  @IsOptional()
  @IsEnum(QualificationResult)
  result?: QualificationResult;

  @IsOptional()
  @IsString()
  campaignId?: string;

  @IsOptional()
  @IsString()
  clientId?: string;

  @IsOptional()
  @IsString()
  buyerRole?: string;

  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsString()
  limit?: string;
}

@TenantScoped()
@PrincipalTypes("operator", "client")
@Controller("lead-qualification")
export class LeadQualificationController {
  constructor(private readonly leadQualificationService: LeadQualificationService) {}

  @Get()
  listQualificationRecords(@Query() query: ListLeadQualificationQueryDto) {
    const parsedLimit = query?.limit ? Number(query.limit) : undefined;
    return this.leadQualificationService.listQualificationRecords({
      result: query?.result,
      campaignId: query?.campaignId,
      clientId: query?.clientId,
      buyerRole: query?.buyerRole,
      q: query?.q,
      limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined
    });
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
  getReviewQueue(@Query("campaignId") campaignId?: string, @Query("clientId") clientId?: string) {
    return this.leadQualificationService.getReviewQueue({ campaignId, clientId });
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
