import { Injectable } from "@nestjs/common";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";

@Injectable()
export class ClientsService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async getPlaceholder() {
    return {
      module: "clients",
      status: "ok"
    };
  }

  async writePlaceholder(dto: BaseWriteDto, context: TenantRequestContext) {
    const event = await this.eventLedgerService.writeNormalizedEvent({
      entityType: "clients",
      entityId: context.tenantId ?? "system",
      eventType: moduleScope("clients", dto.action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload: dto.payload ?? {}
      }
    });

    return {
      module: "clients",
      action: dto.action,
      eventId: event.id
    };
  }
}
