import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { prisma } from "@repo/db";
import { createHash } from "node:crypto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import type { CreateCampaignSandboxSessionDto } from "./dto/create-campaign-sandbox-session.dto";

type SandboxSessionView = Record<string, unknown>;
type CampaignSandboxModeValue = "IMMEDIATE" | "ACCELERATED" | "STEP_THROUGH";
type CampaignSandboxLeadSourceModeValue = "REAL_SAMPLE" | "SYNTHETIC" | "MANUAL_SELECTION" | "MIXED";
type CampaignSandboxSessionStatusValue = "CREATED" | "RUNNING" | "COMPLETED" | "CANCELED" | "FAILED";
type CampaignSandboxDispatchModeValue = "NO_DISPATCH";

const SANDBOX_SESSION_STATUS_CREATED: CampaignSandboxSessionStatusValue = "CREATED";
const SANDBOX_DISPATCH_MODE_NO_DISPATCH: CampaignSandboxDispatchModeValue = "NO_DISPATCH";
const SANDBOX_MODE_IMMEDIATE: CampaignSandboxModeValue = "IMMEDIATE";
const SANDBOX_LEAD_SOURCE_REAL_SAMPLE: CampaignSandboxLeadSourceModeValue = "REAL_SAMPLE";

@Injectable()
export class CampaignSandboxService {
  async listSessions(input: { campaignId?: string; limit?: number }, context: TenantRequestContext): Promise<SandboxSessionView[]> {
    const parsedLimit = Math.max(1, Math.min(input.limit ?? 25, 100));
    const campaignId = input.campaignId?.trim();

    if (campaignId) {
      const campaign = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { clientId: true } });
      if (!campaign) {
        throw new NotFoundException("Campaign not found");
      }
      this.assertClientReadable(campaign.clientId, context);
    }

    const rows = await (prisma as any).campaignSandboxSession.findMany({
      where: campaignId ? { campaignId } : undefined,
      orderBy: [{ createdAt: "desc" }],
      take: parsedLimit,
      include: {
        campaign: {
          select: { id: true, clientId: true, campaignName: true, status: true }
        }
      }
    });

    rows.forEach((row: any) => this.assertClientReadable(row.campaign.clientId, context));
    return rows.map((row: any) => this.toView(row));
  }

  async getSession(sessionId: string, context: TenantRequestContext): Promise<SandboxSessionView> {
    const session = await (prisma as any).campaignSandboxSession.findUnique({
      where: { id: sessionId },
      include: {
        campaign: {
          select: { id: true, clientId: true, campaignName: true, status: true }
        },
        leads: true,
        artifacts: true,
        events: true,
        reviews: true,
        queueStates: true
      }
    });

    if (!session) {
      throw new NotFoundException("Campaign sandbox session not found");
    }

    this.assertClientReadable(session.campaign.clientId, context);
    return this.toView(session);
  }

  async createSession(dto: CreateCampaignSandboxSessionDto, context: TenantRequestContext): Promise<SandboxSessionView> {
    const campaignId = dto.campaignId?.trim();
    if (!campaignId) {
      throw new BadRequestException("campaignId is required");
    }

    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: {
        clientProfile: true,
        playbookVersion: true,
        offerProfile: true,
        sequencePreset: true
      }
    });

    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    this.assertClientReadable(campaign.clientId, context);

    const snapshot = this.buildCampaignSnapshot(campaign);
    const campaignSnapshotHash = this.computeSnapshotHash(snapshot);

    const created = await (prisma as any).campaignSandboxSession.create({
      data: {
        campaignId,
        campaignSnapshotHash,
        campaignSnapshotJson: snapshot,
        createdBy: context.principalId ?? context.principalEmail ?? null,
        status: SANDBOX_SESSION_STATUS_CREATED,
        mode: (dto.mode ?? SANDBOX_MODE_IMMEDIATE) as CampaignSandboxModeValue,
        leadSourceMode: (dto.leadSourceMode ?? SANDBOX_LEAD_SOURCE_REAL_SAMPLE) as CampaignSandboxLeadSourceModeValue,
        dispatchMode: SANDBOX_DISPATCH_MODE_NO_DISPATCH,
        notes: dto.notes,
        comparisonBaselineSessionId: dto.comparisonBaselineSessionId
      }
    });

    await (prisma as any).campaignSandboxEvent.create({
      data: {
        sessionId: created.id,
        eventType: "campaign_sandbox_session_created",
        payload: {
          campaignId,
          campaignSnapshotHash,
          mode: created.mode,
          leadSourceMode: created.leadSourceMode,
          dispatchMode: created.dispatchMode
        }
      }
    });

    await (prisma as any).campaignSandboxQueueState.create({
      data: {
        sessionId: created.id,
        queueKey: "sandbox.no-dispatch",
        stateJson: {
          dispatchMode: SANDBOX_DISPATCH_MODE_NO_DISPATCH,
          status: "QUEUED"
        }
      }
    });

    return this.getSession(created.id, context);
  }

  private buildCampaignSnapshot(campaign: Record<string, unknown>) {
    return {
      capturedAt: new Date().toISOString(),
      campaign: {
        id: campaign.id,
        clientId: campaign.clientId,
        campaignName: campaign.campaignName,
        status: campaign.status,
        launchDate: campaign.launchDate,
        personalizationMode: campaign.personalizationMode,
        compositionPolicy: campaign.compositionPolicy,
        allowDeterministicFallback: campaign.allowDeterministicFallback,
        requireHumanReviewForPremium: campaign.requireHumanReviewForPremium,
        templateSet: campaign.templateSet,
        geographyScope: campaign.geographyScope,
        icpSummary: campaign.icpSummary
      },
      dependencies: {
        clientProfile: campaign.clientProfile,
        playbookVersion: campaign.playbookVersion,
        offerProfile: campaign.offerProfile,
        sequencePreset: campaign.sequencePreset
      },
      dataBoundary: {
        sandboxWritesOnly: true,
        excludesLiveRuntimeTables: [
          "Message",
          "Thread",
          "SuppressionRecord",
          "ReplySLARecord",
          "CampaignEconomicsSnapshot"
        ]
      }
    };
  }

  private computeSnapshotHash(snapshot: unknown): string {
    const stable = JSON.stringify(snapshot);
    return createHash("sha256").update(stable).digest("hex");
  }

  private assertClientReadable(clientId: string, context: TenantRequestContext) {
    if (context.principalType === "client") {
      const effectiveClientId = context.clientId ?? context.tenantId;
      if (!effectiveClientId || effectiveClientId !== clientId) {
        throw new ForbiddenException("Cross-tenant access is forbidden");
      }
    }
  }

  private toView(value: unknown): SandboxSessionView {
    return JSON.parse(JSON.stringify(value)) as SandboxSessionView;
  }
}
