import { Injectable } from "@nestjs/common";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { DedupeService } from "../dedupe/dedupe.service";
import { EventLedgerService } from "../event-ledger/event-ledger.service";

@Injectable()
export class SequenceEnrollmentsService {
  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly dedupeService: DedupeService
  ) {}

  async getPlaceholder() {
    return {
      module: "sequence-enrollments",
      status: "ok"
    };
  }

  async writePlaceholder(dto: BaseWriteDto, context: TenantRequestContext) {
    const payload = dto.payload ?? {};
    const contactId = typeof payload.contactId === "string" ? payload.contactId : undefined;
    const campaignId = typeof payload.campaignId === "string" ? payload.campaignId : undefined;

    if (contactId && campaignId && ["enroll", "enqueue", "send"].includes(dto.action.toLowerCase())) {
      const eligibility = await this.dedupeService.checkSendEligibility(contactId, campaignId);
      if (!eligibility.eligible) {
        return {
          module: "sequence-enrollments",
          action: dto.action,
          blocked: true,
          reasons: eligibility.reasons
        };
      }
    }

    const event = await this.eventLedgerService.writeNormalizedEvent({
      entityType: "sequence-enrollments",
      entityId: context.tenantId ?? "system",
      eventType: moduleScope("sequence-enrollments", dto.action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });

    return {
      module: "sequence-enrollments",
      action: dto.action,
      eventId: event.id
    };
  }
}
