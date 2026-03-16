import { BadRequestException, Injectable } from "@nestjs/common";
import {
  OfferStatus,
  PlaybookVersionStatus,
  SequencePresetStatus,
  TemplateStatus,
  prisma
} from "@repo/db";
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
    await this.assertApprovedReferences(dto.payload);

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

  private async assertApprovedReferences(payload?: Record<string, unknown>) {
    if (!payload) return;

    const playbookVersionId =
      typeof payload.playbookVersionId === "string" ? payload.playbookVersionId : undefined;
    const sequencePresetId =
      typeof payload.sequencePresetId === "string" ? payload.sequencePresetId : undefined;
    const offerProfileId =
      typeof payload.offerProfileId === "string" ? payload.offerProfileId : undefined;
    const templateIds = Array.isArray(payload.templateIds)
      ? payload.templateIds.filter((value): value is string => typeof value === "string")
      : [];

    if (playbookVersionId) {
      const version = await prisma.playbookVersion.findUnique({ where: { id: playbookVersionId } });
      if (!version || version.status !== PlaybookVersionStatus.APPROVED) {
        throw new BadRequestException("Campaign must reference an APPROVED playbook version");
      }
    }

    if (sequencePresetId) {
      const preset = await prisma.sequencePreset.findUnique({ where: { id: sequencePresetId } });
      if (!preset || preset.status !== SequencePresetStatus.APPROVED) {
        throw new BadRequestException("Campaign must reference an APPROVED sequence preset");
      }
    }

    if (offerProfileId) {
      const offer = await prisma.offerProfile.findUnique({ where: { id: offerProfileId } });
      if (!offer || offer.status !== OfferStatus.APPROVED) {
        throw new BadRequestException("Campaign must reference an APPROVED offer profile");
      }
    }

    if (templateIds.length > 0) {
      const templates = await prisma.template.findMany({
        where: { id: { in: templateIds } },
        select: { id: true, status: true }
      });

      if (templates.length !== templateIds.length) {
        throw new BadRequestException("One or more referenced templates do not exist");
      }

      const invalidTemplate = templates.find((template) => template.status !== TemplateStatus.APPROVED);
      if (invalidTemplate) {
        throw new BadRequestException("Campaign must reference APPROVED templates only");
      }
    }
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
