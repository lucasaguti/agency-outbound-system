import { Body, Controller, Get, Post } from "@nestjs/common";
import { IsNotEmpty, IsObject, IsOptional, IsString } from "class-validator";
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

@Controller("event-ledger")
export class EventLedgerController {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  @Get("placeholder")
  getPlaceholder() {
    return this.eventLedgerService.getPlaceholder();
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
