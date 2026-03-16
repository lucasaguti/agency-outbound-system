import { Injectable } from "@nestjs/common";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";

@Injectable()
export class SuppressionsService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async getPlaceholder() {
    return {
      module: "suppressions",
      status: "ok"
    };
  }

  async writePlaceholder(dto: BaseWriteDto, context: TenantRequestContext) {
    const event = await this.eventLedgerService.writeNormalizedEvent({
      entityType: "suppressions",
      entityId: context.tenantId ?? "system",
      eventType: moduleScope("suppressions", dto.action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload: dto.payload ?? {}
      }
    });

    return {
      module: "suppressions",
      action: dto.action,
      eventId: event.id
    };
  }

  async override(dto: BaseWriteDto, context: TenantRequestContext) {
    const event = await this.eventLedgerService.writeNormalizedEvent({
      entityType: "suppressions",
      entityId: context.tenantId ?? "system",
      eventType: moduleScope("suppressions", "override"),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        overrideType: "suppression_override",
        context,
        payload: dto.payload ?? {}
      }
    });

    return {
      module: "suppressions",
      action: "override",
      eventId: event.id
    };
  }
}
