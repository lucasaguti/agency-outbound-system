import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { validateLaneInputs } from "../readiness/validation-rules";

type UpsertCsvUploadInput = {
  storageKey: string;
  originalFilename: string;
  rowCount?: number;
  parseStatus?: string;
  parseNotes?: string;
};

type UpsertDiscoveryConfigInput = {
  industryKeywords?: string;
  roleKeywords?: string;
  companySizeMin?: number;
  companySizeMax?: number;
  websiteSignals?: string;
  geographyModeSnapshot: string;
  discoveryNotes?: string;
};

@Injectable()
export class CampaignLaneInputService {
  constructor(private readonly prisma: PrismaService) {}

  private asString(value: unknown): string | undefined {
    return typeof value === "string" ? value : undefined;
  }

  private asLaneMode(value: unknown): "A" | "B" | "DUAL" | undefined {
    if (value === "A" || value === "B" || value === "DUAL") return value;
    return undefined;
  }

  async upsertCsvUploadMetadata(campaignId: string, uploadedByUserId: string, input: UpsertCsvUploadInput) {
    const campaign = await this.prisma.client.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException("Campaign not found");
    const laneMode = this.asLaneMode(campaign.laneMode);
    if (!laneMode || !["A", "DUAL"].includes(laneMode)) {
      throw new BadRequestException("CSV upload metadata is only allowed for lane A or DUAL campaigns");
    }

    return this.prisma.client.campaignCsvUpload.create({
      data: {
        campaignId,
        uploadedByUserId,
        storageKey: input.storageKey,
        originalFilename: input.originalFilename,
        rowCount: input.rowCount,
        parseStatus: input.parseStatus,
        parseNotes: input.parseNotes
      }
    });
  }

  async upsertDiscoveryConfig(campaignId: string, input: UpsertDiscoveryConfigInput) {
    const campaign = await this.prisma.client.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException("Campaign not found");
    const laneMode = this.asLaneMode(campaign.laneMode);
    if (!laneMode || !["B", "DUAL"].includes(laneMode)) {
      throw new BadRequestException("Discovery config is only allowed for lane B or DUAL campaigns");
    }

    const existing = await this.prisma.client.campaignCandidateDiscoveryConfig.findFirst({ where: { campaignId } });
    const existingId = this.asString(existing?.id);
    if (existing) {
      return this.prisma.client.campaignCandidateDiscoveryConfig.update({
        where: { id: existingId ?? "" },
        data: { ...input }
      });
    }

    return this.prisma.client.campaignCandidateDiscoveryConfig.create({
      data: {
        campaignId,
        ...input
      }
    });
  }

  async getLaneInputPresenceSummary(campaignId: string) {
    const campaign = await this.prisma.client.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException("Campaign not found");

    const [csvUpload, discoveryConfig] = await Promise.all([
      this.prisma.client.campaignCsvUpload.findFirst({ where: { campaignId }, orderBy: { uploadedAt: "desc" } }),
      this.prisma.client.campaignCandidateDiscoveryConfig.findFirst({ where: { campaignId }, orderBy: { updatedAt: "desc" } })
    ]);

    const checks = validateLaneInputs(this.asLaneMode(campaign.laneMode), {
      csvUploadPresent: Boolean(csvUpload),
      discoveryConfigPresent: Boolean(discoveryConfig)
    });

    return {
      laneMode: campaign.laneMode,
      csvUploadPresent: Boolean(csvUpload),
      discoveryConfigPresent: Boolean(discoveryConfig),
      latestCsvUpload: csvUpload,
      latestDiscoveryConfig: discoveryConfig,
      checks
    };
  }
}

