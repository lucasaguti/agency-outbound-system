import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";

@Injectable()
export class CampaignLaunchAuditService {
  constructor(private readonly prisma: PrismaService) {}

  async createEvent(
    campaignLaunchRecordId: string,
    eventType: "REQUESTED" | "ACCEPTED" | "REJECTED" | "ACTIVATION_QUEUED",
    detailsJson?: unknown
  ) {
    return this.prisma.client.launchRecordEvent.create({
      data: {
        campaignLaunchRecordId,
        eventType,
        detailsJson: (detailsJson ?? undefined) as object | undefined
      }
    });
  }

  async getLaunchHistory(campaignId: string) {
    const records = await this.prisma.client.campaignLaunchRecord.findMany({
      where: { campaignId },
      orderBy: { createdAt: "desc" }
    });

    const events = await this.prisma.client.launchRecordEvent.findMany({
      where: { campaignLaunchRecord: { campaignId } },
      orderBy: { createdAt: "desc" }
    });

    return { records, events };
  }
}

