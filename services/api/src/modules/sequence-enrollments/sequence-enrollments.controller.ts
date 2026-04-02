import { Body, Controller, Get, Post } from "@nestjs/common";
import { Param, Query } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { EnqueueDueWorkDto } from "./dto/enqueue-due-work.dto";
import { EnrollSequenceContactDto } from "./dto/enroll-sequence-contact.dto";
import { SequenceEnrollmentsService } from "./sequence-enrollments.service";

@PrincipalTypes("operator")
@Controller("sequence-enrollments")
export class SequenceEnrollmentsController {
  constructor(private readonly sequenceEnrollmentsService: SequenceEnrollmentsService) {}

  @Get()
  listSequenceEnrollments(
    @Query("campaignId") campaignId?: string,
    @Query("contactId") contactId?: string,
    @Query("status") status?: string,
    @Query("limit") limit?: string
  ) {
    const parsedLimit = limit ? Number(limit) : undefined;
    return this.sequenceEnrollmentsService.listSequenceEnrollments({
      campaignId,
      contactId,
      status,
      limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined
    });
  }

  @Post("enroll")
  enroll(@Body() dto: EnrollSequenceContactDto, @RequestContext() context: TenantRequestContext) {
    return this.sequenceEnrollmentsService.enrollContact(dto, context);
  }

  @Post("enqueue-due-work")
  enqueueDueWork(@Body() dto: EnqueueDueWorkDto, @RequestContext() context: TenantRequestContext) {
    return this.sequenceEnrollmentsService.enqueueDueWork(context, dto.reason);
  }

  @Get("placeholder")
  getPlaceholder() {
    return this.sequenceEnrollmentsService.getPlaceholder();
  }

  @Get(":enrollmentId")
  getSequenceEnrollment(@Param("enrollmentId") enrollmentId: string) {
    return this.sequenceEnrollmentsService.getSequenceEnrollment(enrollmentId);
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: BaseWriteDto, @RequestContext() context: TenantRequestContext) {
    return this.sequenceEnrollmentsService.writePlaceholder(dto, context);
  }
}
