import { Injectable } from "@nestjs/common";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";

@Injectable()
export class SequenceEnrollmentsService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async getPlaceholder() {
    return {
      module: "sequence-enrollments",
      status: "ok"
    };
  }

  async writePlaceholder(dto: BaseWriteDto, context: TenantRequestContext) {
    const event = await this.eventLedgerService.writeNormalizedEvent({
      entityType: "sequence-enrollments",
      entityId: context.tenantId ?? "system",
      eventType: moduleScope("sequence-enrollments", dto.action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload: dto.payload ?? {}
      }
    });

    return {
      module: "sequence-enrollments",
      action: dto.action,
      eventId: event.id
    };
  }
}
