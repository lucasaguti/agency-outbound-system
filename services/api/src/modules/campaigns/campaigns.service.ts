import { Injectable } from "@nestjs/common";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";

@Injectable()
export class CampaignsService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async getPlaceholder() {
    return {
      module: "campaigns",
      status: "ok"
    };
  }

  async writePlaceholder(dto: BaseWriteDto, context: TenantRequestContext) {
    const event = await this.eventLedgerService.writeNormalizedEvent({
      entityType: "campaigns",
      entityId: context.tenantId ?? "system",
      eventType: moduleScope("campaigns", dto.action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload: dto.payload ?? {}
      }
    });

    return {
      module: "campaigns",
      action: dto.action,
      eventId: event.id
    };
  }

  async freezeOverride(dto: BaseWriteDto, context: TenantRequestContext) {
    const event = await this.eventLedgerService.writeNormalizedEvent({
      entityType: "campaigns",
      entityId: context.tenantId ?? "system",
      eventType: moduleScope("campaigns", "freeze_override"),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        overrideType: "campaign_freeze_override",
        context,
        payload: dto.payload ?? {}
      }
    });

    return {
      module: "campaigns",
      action: "freeze_override",
      eventId: event.id
    };
  }
}
