import { Controller, Get, Query } from "@nestjs/common";
import { IsOptional, IsString } from "class-validator";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { EventLedgerService } from "./event-ledger.service";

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

}
