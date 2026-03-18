import { Body, Controller, Get, Param, Patch, Post } from "@nestjs/common";
import { HandoffQualificationStatus, HandoffStatus } from "@repo/db";
import { IsBoolean, IsDateString, IsEnum, IsOptional, IsString } from "class-validator";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { HandoffsService } from "./handoffs.service";

class CreateHandoffDto {
  @IsString()
  threadId!: string;

  @IsString()
  handoffType!: string;

  @IsOptional()
  @IsString()
  sourceReplyId?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsEnum(HandoffQualificationStatus)
  qualificationStatus?: HandoffQualificationStatus;

  @IsOptional()
  @IsBoolean()
  clientVisibleFlag?: boolean;
}

class UpdateHandoffDto {
  @IsOptional()
  @IsEnum(HandoffStatus)
  status?: HandoffStatus;

  @IsOptional()
  @IsEnum(HandoffQualificationStatus)
  qualificationStatus?: HandoffQualificationStatus;

  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @IsOptional()
  @IsDateString()
  heldAt?: string;

  @IsOptional()
  @IsString()
  disqualificationReason?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsBoolean()
  clientVisibleFlag?: boolean;
}

class QualificationOverrideDto {
  @IsString()
  handoffId!: string;

  @IsEnum(HandoffQualificationStatus)
  qualificationStatus!: HandoffQualificationStatus;

  @IsOptional()
  @IsString()
  notes?: string;
}

@PrincipalTypes("operator")
@Controller("handoffs")
export class HandoffsController {
  constructor(private readonly handoffsService: HandoffsService) {}

  @Get("thread/:threadId")
  listForThread(@Param("threadId") threadId: string, @RequestContext() context: TenantRequestContext) {
    return this.handoffsService.listForThread(threadId, context);
  }

  @Post()
  createHandoff(@Body() dto: CreateHandoffDto, @RequestContext() context: TenantRequestContext) {
    return this.handoffsService.createHandoff(dto, context);
  }

  @Patch(":handoffId")
  updateHandoff(
    @Param("handoffId") handoffId: string,
    @Body() dto: UpdateHandoffDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.handoffsService.updateHandoff(handoffId, dto, context);
  }

  @Post("qualification-override")
  qualificationOverride(@Body() dto: QualificationOverrideDto, @RequestContext() context: TenantRequestContext) {
    return this.handoffsService.qualificationOverride(dto, context);
  }
}
