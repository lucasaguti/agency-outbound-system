import { Injectable, NotFoundException } from "@nestjs/common";
import { ActivationStatus, DispatchJobStatus, EnrollmentStatus, Prisma } from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";

@Injectable()
export class CampaignRuntimeSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  private asString(value: unknown): string | null {
    return typeof value === "string" ? value : null;
  }

  private asDate(value: unknown): Date | null {
    return value instanceof Date ? value : null;
  }

  async refresh(campaignId: string) {
    const campaign = await this.prisma.client.campaign.findUnique({
      where: { id: campaignId },
      include: {
        launchRecords: { orderBy: { createdAt: "desc" }, take: 1 },
        activationRecords: { orderBy: { createdAt: "desc" }, take: 1 },
        dispatchPlanningRuns: { orderBy: { createdAt: "desc" }, take: 1 }
      }
    });
    if (!campaign) throw new NotFoundException("campaign_not_found");

    const [readyCandidateCount, enrollmentCounts, dispatchCounts, repliedCount] = await Promise.all([
      this.prisma.client.outboundCandidate.count({ where: { campaignId, status: "READY" } }),
      this.prisma.client.campaignEnrollment.groupBy({
        by: ["status"],
        where: { campaignId },
        _count: { _all: true }
      }),
      this.prisma.client.dispatchJob.groupBy({
        by: ["status"],
        where: { campaignId },
        _count: { _all: true }
      }),
      this.prisma.client.campaignEnrollment.count({ where: { campaignId, status: EnrollmentStatus.REPLIED } })
    ]);

    const enrollmentMap = new Map(enrollmentCounts.map((entry) => [String(entry.status), entry._count._all]));
    const dispatchMap = new Map(dispatchCounts.map((entry) => [String(entry.status), entry._count._all]));

    const activeEnrollmentCount =
      (enrollmentMap.get("ENROLLED") ?? 0) + (enrollmentMap.get("DISPATCHED") ?? 0) + (enrollmentMap.get("PENDING") ?? 0);
    const totalEnrollments = Array.from(enrollmentMap.values()).reduce((sum, count) => sum + count, 0);

    const queuedDispatchJobs = (dispatchMap.get("QUEUED") ?? 0) + (dispatchMap.get("PLANNED") ?? 0);
    const readyToSendDispatchJobs = dispatchMap.get("READY_TO_SEND") ?? 0;
    const sentDispatchJobs = dispatchMap.get(String(DispatchJobStatus.SENT)) ?? 0;
    const failedDispatchJobs = dispatchMap.get(String(DispatchJobStatus.FAILED)) ?? 0;

    const latestLaunchRecordId = campaign.launchRecords[0]?.id ?? null;
    const latestActivationRecord = campaign.activationRecords[0] ?? null;
    const latestPlanningRunId = campaign.dispatchPlanningRuns[0]?.id ?? null;
    const launchRecordId = this.asString(latestLaunchRecordId);
    const activationRecordId = this.asString(latestActivationRecord?.id ?? null);
    const planningRunId = this.asString(latestPlanningRunId);
    const lastPlannedAt = this.asDate(campaign.dispatchPlanningRuns[0]?.createdAt ?? null);
    const campaignStatus = this.asString(campaign.status) ?? "UNKNOWN";

    return this.prisma.client.campaignRuntimeSummary.upsert({
      where: { campaignId },
      create: {
        campaignId,
        launchRecordId,
        latestActivationRecordId: activationRecordId,
        latestPlanningRunId: planningRunId,
        activationStatus: latestActivationRecord ? this.toActivationStatus(String(latestActivationRecord.status)) : null,
        readyCandidateCount,
        activeEnrollmentCount,
        totalEnrollments,
        queuedDispatchJobs,
        readyToSendDispatchJobs,
        sentDispatchJobs,
        failedDispatchJobs,
        repliedCount,
        lastPlannedAt,
        lastSentAt: null,
        lastEventAt: new Date(),
        summaryJson: {
          source: "campaign-runtime-summary-service.step08",
          campaignStatus
        } as Prisma.InputJsonValue
      },
      update: {
        launchRecordId,
        latestActivationRecordId: activationRecordId,
        latestPlanningRunId: planningRunId,
        activationStatus: latestActivationRecord ? this.toActivationStatus(String(latestActivationRecord.status)) : null,
        readyCandidateCount,
        activeEnrollmentCount,
        totalEnrollments,
        queuedDispatchJobs,
        readyToSendDispatchJobs,
        sentDispatchJobs,
        failedDispatchJobs,
        repliedCount,
        lastPlannedAt,
        lastEventAt: new Date(),
        summaryJson: {
          source: "campaign-runtime-summary-service.step08",
          campaignStatus
        } as Prisma.InputJsonValue
      }
    });
  }

  private toActivationStatus(status: string): ActivationStatus {
    if (status === "RUNNING") return ActivationStatus.RUNNING;
    if (status === "SUCCEEDED") return ActivationStatus.SUCCEEDED;
    if (status === "FAILED") return ActivationStatus.FAILED;
    return ActivationStatus.QUEUED;
  }
}

