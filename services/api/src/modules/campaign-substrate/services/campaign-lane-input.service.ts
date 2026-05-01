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

  async upsertCsvUploadMetadata(campaignId: string, uploadedByUserId: string, input: UpsertCsvUploadInput) {
    const campaign = await this.prisma.client.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException("Campaign not found");
    if (!campaign.laneMode || !["A", "DUAL"].includes(campaign.laneMode)) {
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
    if (!campaign.laneMode || !["B", "DUAL"].includes(campaign.laneMode)) {
      throw new BadRequestException("Discovery config is only allowed for lane B or DUAL campaigns");
    }

    const existing = await this.prisma.client.campaignCandidateDiscoveryConfig.findFirst({ where: { campaignId } });
    if (existing) {
      return this.prisma.client.campaignCandidateDiscoveryConfig.update({
        where: { id: existing.id },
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

    const checks = validateLaneInputs((campaign.laneMode as "A" | "B" | "DUAL" | undefined) ?? undefined, {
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

