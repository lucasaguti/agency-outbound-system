import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { EvaluationWindowStatus, prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { UpdateCampaignEvaluationWindowDto } from "./dto/update-campaign-evaluation-window.dto";

@Injectable()
export class CampaignEvaluationWindowsService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listWindows() {
    return prisma.campaignEvaluationWindow.findMany({
      orderBy: [{ startsAt: "desc" }],
      include: {
        campaign: {
          select: {
            id: true,
            campaignName: true,
            status: true
          }
        }
      }
    });
  }

  async getWindowByCampaign(campaignId: string) {
    const window = await prisma.campaignEvaluationWindow.findUnique({
      where: { campaignId },
      include: {
        campaign: {
          select: {
            id: true,
            campaignName: true,
            status: true
          }
        }
      }
    });

    if (!window) {
      throw new NotFoundException("Campaign evaluation window not found");
    }

    return window;
  }

  async updateWindow(campaignId: string, dto: UpdateCampaignEvaluationWindowDto, context: TenantRequestContext) {
    const existing = await prisma.campaignEvaluationWindow.findUnique({ where: { campaignId } });
    if (!existing) {
      throw new NotFoundException("Campaign evaluation window not found");
    }
    if (existing.status !== EvaluationWindowStatus.ACTIVE) {
      throw new BadRequestException("Only ACTIVE evaluation windows can be updated");
    }

    const updated = await prisma.campaignEvaluationWindow.update({
      where: { campaignId },
      data: {
        endsAt: dto.endsAt ? new Date(dto.endsAt) : undefined,
        minimumSentThreshold: dto.minimumSentThreshold,
        currentSentCount: dto.currentSentCount
      }
    });

    await this.writeWindowEvent(updated.id, "freeze_window_updated", context, {
      campaignId,
      endsAt: updated.endsAt.toISOString(),
      minimumSentThreshold: updated.minimumSentThreshold,
      currentSentCount: updated.currentSentCount
    });

    return updated;
  }

  async completeWindow(campaignId: string, context: TenantRequestContext) {
    const existing = await prisma.campaignEvaluationWindow.findUnique({ where: { campaignId } });
    if (!existing) {
      throw new NotFoundException("Campaign evaluation window not found");
    }

    const completed = await prisma.campaignEvaluationWindow.update({
      where: { campaignId },
      data: {
        status: EvaluationWindowStatus.COMPLETED,
        endsAt: new Date()
      }
    });

    await this.writeWindowEvent(completed.id, "freeze_completed", context, {
      campaignId,
      status: completed.status
    });

    return completed;
  }

  async overrideWindow(
    campaignId: string,
    dto: { overrideReason: string; overriddenBy?: string },
    context: TenantRequestContext
  ) {
    const existing = await prisma.campaignEvaluationWindow.findUnique({ where: { campaignId } });
    if (!existing) {
      throw new NotFoundException("Campaign evaluation window not found");
    }
    if (!dto.overrideReason?.trim()) {
      throw new BadRequestException("overrideReason is required");
    }

    const overridden = await prisma.campaignEvaluationWindow.update({
      where: { campaignId },
      data: {
        status: EvaluationWindowStatus.OVERRIDDEN,
        overrideReason: dto.overrideReason,
        overriddenBy: dto.overriddenBy ?? context.principalId,
        endsAt: new Date()
      }
    });

    await this.writeWindowEvent(overridden.id, "freeze_overridden", context, {
      campaignId,
      overrideReason: dto.overrideReason,
      overriddenBy: overridden.overriddenBy
    });

    return overridden;
  }

  private async writeWindowEvent(entityId: string, action: string, context: TenantRequestContext, payload: object) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "campaign-evaluation-window",
      entityId,
      eventType: moduleScope("campaign-evaluation-windows", action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });
  }
}
