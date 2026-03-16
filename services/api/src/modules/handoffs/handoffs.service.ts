import { Injectable } from "@nestjs/common";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";

@Injectable()
export class HandoffsService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async getPlaceholder() {
    return {
      module: "handoffs",
      status: "ok"
    };
  }

  async writePlaceholder(dto: BaseWriteDto, context: TenantRequestContext) {
    const event = await this.eventLedgerService.writeNormalizedEvent({
      entityType: "handoffs",
      entityId: context.tenantId ?? "system",
      eventType: moduleScope("handoffs", dto.action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload: dto.payload ?? {}
      }
    });

    return {
      module: "handoffs",
      action: dto.action,
      eventId: event.id
    };
  }

  async qualificationOverride(dto: BaseWriteDto, context: TenantRequestContext) {
    const event = await this.eventLedgerService.writeNormalizedEvent({
      entityType: "handoffs",
      entityId: context.tenantId ?? "system",
      eventType: moduleScope("handoffs", "qualification_override"),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        overrideType: "handoff_qualification_override",
        context,
        payload: dto.payload ?? {}
      }
    });

    return {
      module: "handoffs",
      action: "qualification_override",
      eventId: event.id
    };
  }
}
