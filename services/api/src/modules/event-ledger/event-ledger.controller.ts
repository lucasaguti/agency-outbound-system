import { Body, Controller, Get, Post, Query } from "@nestjs/common";
import { IsNotEmpty, IsObject, IsOptional, IsString } from "class-validator";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { EventLedgerService } from "./event-ledger.service";

class EventLedgerPlaceholderWriteDto {
  @IsString()
  @IsNotEmpty()
  entityType!: string;

  @IsString()
  @IsNotEmpty()
  entityId!: string;

  @IsString()
  @IsNotEmpty()
  eventType!: string;

  @IsOptional()
  @IsObject()
  normalizedPayload?: Record<string, unknown>;
}

class EventTimelineQueryDto {
  @IsOptional()
  @IsString()
  entityType?: string;

  @IsOptional()
  @IsString()
  entityId?: string;

  @IsOptional()
  @IsString()
  eventType?: string;

  @IsOptional()
  @IsString()
  limit?: string;
}

@Controller("event-ledger")
export class EventLedgerController {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.eventLedgerService.getPlaceholder();
  }

  @PrincipalTypes("operator")
  @Get("timeline")
  listTimeline(@Query() query: EventTimelineQueryDto) {
    const parsedLimit = query?.limit ? Number(query.limit) : undefined;
    return this.eventLedgerService.listTimeline({
      entityType: query?.entityType,
      entityId: query?.entityId,
      eventType: query?.eventType,
      limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined
    });
  }

  @Post("placeholder-write")
  writePlaceholder(@Body() dto: EventLedgerPlaceholderWriteDto) {
    return this.eventLedgerService.writeNormalizedEvent({
      entityType: dto.entityType,
      entityId: dto.entityId,
      eventType: dto.eventType,
      normalizedPayload: dto.normalizedPayload,
      eventSource: "SYSTEM_RULE"
    });
  }
}
