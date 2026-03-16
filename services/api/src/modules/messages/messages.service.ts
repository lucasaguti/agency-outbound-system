import { Injectable } from "@nestjs/common";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";

@Injectable()
export class MessagesService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async getPlaceholder() {
    return {
      module: "messages",
      status: "ok"
    };
  }

  async writePlaceholder(dto: BaseWriteDto, context: TenantRequestContext) {
    const event = await this.eventLedgerService.writeNormalizedEvent({
      entityType: "messages",
      entityId: context.tenantId ?? "system",
      eventType: moduleScope("messages", dto.action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload: dto.payload ?? {}
      }
    });

    return {
      module: "messages",
      action: dto.action,
      eventId: event.id
    };
  }

  async manualSendOverride(dto: BaseWriteDto, context: TenantRequestContext) {
    const event = await this.eventLedgerService.writeNormalizedEvent({
      entityType: "messages",
      entityId: context.tenantId ?? "system",
      eventType: moduleScope("messages", "manual_send_override"),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        overrideType: "manual_send_override",
        context,
        payload: dto.payload ?? {}
      }
    });

    return {
      module: "messages",
      action: "manual_send_override",
      eventId: event.id
    };
  }
}
