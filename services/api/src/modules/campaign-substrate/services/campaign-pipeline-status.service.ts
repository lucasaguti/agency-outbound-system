import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";

@Injectable()
export class CampaignPipelineStatusService {
  constructor(private readonly prisma: PrismaService) {}

  async getPipelineStatus(campaignId: string) {
    const campaign = await this.prisma.client.campaign.findUnique({
      where: { id: campaignId },
      include: {
        candidateSourceRuns: { orderBy: { createdAt: "desc" }, take: 20 },
        candidateNormalizationRuns: { orderBy: { createdAt: "desc" }, take: 20 },
        candidatePoolSummary: true,
        candidatePoolPopulationRecords: { orderBy: { createdAt: "desc" }, take: 1 },
        candidatePoolTarget: true
      }
    });
    if (!campaign) throw new NotFoundException("Campaign not found");

    return {
      campaignId: campaign.id,
      campaignStatus: campaign.status,
      laneMode: campaign.laneMode,
      sourceRuns: campaign.candidateSourceRuns,
      normalizationRuns: campaign.candidateNormalizationRuns,
      poolSummary: campaign.candidatePoolSummary,
      latestPopulationRecord: campaign.candidatePoolPopulationRecords[0] ?? null,
      poolTarget: campaign.candidatePoolTarget
    };
  }

  async getRuntime(campaignId: string) {
    const campaign = await this.prisma.client.campaign.findUnique({
      where: { id: campaignId },
      include: {
        runtimeSummary: true,
        launchRecords: { orderBy: { createdAt: "desc" }, take: 1 },
        activationRecords: { orderBy: { createdAt: "desc" }, take: 1 },
        dispatchPlanningRuns: { orderBy: { createdAt: "desc" }, take: 1 }
      }
    });
    if (!campaign) throw new NotFoundException("Campaign not found");

    return {
      campaignId: campaign.id,
      campaignStatus: campaign.status,
      runtimeSummary: campaign.runtimeSummary,
      latestLaunchRecord: campaign.launchRecords[0] ?? null,
      latestActivationRecord: campaign.activationRecords[0] ?? null,
      latestPlanningRun: campaign.dispatchPlanningRuns[0] ?? null
    };
  }

  async listDispatchJobs(campaignId: string, page = 1, pageSize = 50) {
    const p = Math.max(1, page);
    const s = Math.min(200, Math.max(1, pageSize));
    const [rows, total] = await Promise.all([
      this.prisma.client.dispatchJob.findMany({
        where: { campaignId },
        include: {
          messageArtifact: true,
          sendGridAttempts: { orderBy: { attemptedAt: "desc" }, take: 5 },
          dispatchEvents: { orderBy: { occurredAt: "desc" }, take: 10 }
        },
        orderBy: { createdAt: "desc" },
        skip: (p - 1) * s,
        take: s
      }),
      this.prisma.client.dispatchJob.count({ where: { campaignId } })
    ]);
    return { page: p, pageSize: s, total, rows };
  }

  async listEnrollments(campaignId: string, page = 1, pageSize = 50) {
    const p = Math.max(1, page);
    const s = Math.min(200, Math.max(1, pageSize));
    const [rows, total] = await Promise.all([
      this.prisma.client.campaignEnrollment.findMany({
        where: { campaignId },
        include: {
          outboundCandidate: true,
          dispatchJobs: { orderBy: { createdAt: "desc" }, take: 10 }
        },
        orderBy: { createdAt: "desc" },
        skip: (p - 1) * s,
        take: s
      }),
      this.prisma.client.campaignEnrollment.count({ where: { campaignId } })
    ]);
    return { page: p, pageSize: s, total, rows };
  }

  async getDispatchJob(dispatchJobId: string) {
    const row = await this.prisma.client.dispatchJob.findUnique({
      where: { id: dispatchJobId },
      include: {
        campaign: { select: { id: true, campaignName: true, status: true } },
        enrollment: { include: { outboundCandidate: true } },
        messageArtifact: true,
        sendGridAttempts: { orderBy: { attemptedAt: "desc" } },
        dispatchEvents: { orderBy: { occurredAt: "desc" } }
      }
    });
    if (!row) throw new NotFoundException("Dispatch job not found");
    return row;
  }

  async listCandidates(input: {
    campaignId: string;
    status?: string;
    lane?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = Math.max(1, input.page ?? 1);
    const pageSize = Math.min(200, Math.max(1, input.pageSize ?? 50));

    const where = {
      campaignId: input.campaignId,
      ...(input.status ? { status: input.status as any } : {}),
      ...(input.lane ? { sourceLane: input.lane as any } : {})
    };

    const [rows, total] = await Promise.all([
      this.prisma.client.outboundCandidate.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.client.outboundCandidate.count({ where })
    ]);

    return { page, pageSize, total, rows };
  }

  async getPoolSummary(campaignId: string) {
    const summary = await this.prisma.client.campaignCandidatePoolSummary.findUnique({ where: { campaignId } });
    if (!summary) throw new NotFoundException("Pool summary not found");
    return summary;
  }

  async listSourceRuns(campaignId: string, page = 1, pageSize = 50) {
    const p = Math.max(1, page);
    const s = Math.min(200, Math.max(1, pageSize));
    const [rows, total] = await Promise.all([
      this.prisma.client.candidateSourceRun.findMany({
        where: { campaignId },
        orderBy: { createdAt: "desc" },
        skip: (p - 1) * s,
        take: s
      }),
      this.prisma.client.candidateSourceRun.count({ where: { campaignId } })
    ]);
    return { page: p, pageSize: s, total, rows };
  }

  async listRawInputs(sourceRunId: string, page = 1, pageSize = 50) {
    const p = Math.max(1, page);
    const s = Math.min(200, Math.max(1, pageSize));
    const [rows, total] = await Promise.all([
      this.prisma.client.rawCandidateInput.findMany({
        where: { candidateSourceRunId: sourceRunId },
        orderBy: { createdAt: "desc" },
        skip: (p - 1) * s,
        take: s
      }),
      this.prisma.client.rawCandidateInput.count({ where: { candidateSourceRunId: sourceRunId } })
    ]);
    return { page: p, pageSize: s, total, rows };
  }

  async listDedupeDecisions(sourceRunId: string, page = 1, pageSize = 50) {
    const p = Math.max(1, page);
    const s = Math.min(200, Math.max(1, pageSize));
    const [rows, total] = await Promise.all([
      this.prisma.client.candidateDedupeDecision.findMany({
        where: { candidateSourceRunId: sourceRunId },
        orderBy: { createdAt: "desc" },
        skip: (p - 1) * s,
        take: s
      }),
      this.prisma.client.candidateDedupeDecision.count({ where: { candidateSourceRunId: sourceRunId } })
    ]);
    return { page: p, pageSize: s, total, rows };
  }

  async listNormalizedCandidates(sourceRunId: string, page = 1, pageSize = 50) {
    const p = Math.max(1, page);
    const s = Math.min(200, Math.max(1, pageSize));
    const [rows, total] = await Promise.all([
      this.prisma.client.outboundCandidate.findMany({
        where: { candidateSourceRunId: sourceRunId },
        orderBy: { createdAt: "desc" },
        skip: (p - 1) * s,
        take: s
      }),
      this.prisma.client.outboundCandidate.count({ where: { candidateSourceRunId: sourceRunId } })
    ]);
    return { page: p, pageSize: s, total, rows };
  }
}

