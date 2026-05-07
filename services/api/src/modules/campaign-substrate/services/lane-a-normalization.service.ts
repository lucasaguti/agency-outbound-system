import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { CandidateSourceLane, SourceRunStatus, SourceRunType } from "@repo/db";
import type { Prisma } from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import type { RequestContext } from "../../auth/session-auth.types";
import type { NormalizedCandidateDto } from "../dto/normalized-candidate.dto";
import {
  normalizeCandidateInput,
  validateNormalizedCandidateForInsertion
} from "../readiness/candidate-normalization-and-dedupe";

type LaneACsvProviderResult = {
  outputs: Array<{
    organizationName?: string;
    organizationDomain?: string;
    organizationWebsite?: string;
    organizationGeography?: string;
    fullName?: string;
    roleTitle?: string;
    workEmail?: string;
    linkedInUrl?: string;
    confidenceScore?: number;
    qualityMetadataJson?: Record<string, unknown>;
    provenanceJson?: Record<string, unknown>;
    rawEvidence?: Record<string, unknown>;
  }>;
};

@Injectable()
export class SeamOnlyLaneACsvProvider {
  async normalize(): Promise<LaneACsvProviderResult> {
    throw new BadRequestException("lane_a_provider_capability_unavailable: csv normalization adapter seam exists but no production adapter is wired");
  }
}

@Injectable()
export class LaneANormalizationService {
  private readonly modelSnapshot = "gpt-5.2";

  constructor(
    private readonly prisma: PrismaService,
    private readonly provider: SeamOnlyLaneACsvProvider
  ) {}

  private asString(value: unknown): string | undefined {
    return typeof value === "string" ? value : undefined;
  }

  private asLaneMode(value: unknown): "A" | "B" | "DUAL" | undefined {
    return value === "A" || value === "B" || value === "DUAL" ? value : undefined;
  }

  private toJson(value: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(value ?? {})) as Prisma.InputJsonValue;
  }

  async runLaunchNormalization(campaignId: string, context: RequestContext | undefined) {
    const campaign = await this.prisma.client.campaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException("Campaign not found");
    if (String(campaign.status) !== "LAUNCHED") throw new BadRequestException("campaign_not_launched");
    const laneMode = this.asLaneMode(campaign.laneMode);
    if (!laneMode || !["A", "DUAL"].includes(laneMode)) {
      throw new BadRequestException("Lane A normalization is only allowed for lane A or DUAL campaigns");
    }

    const latestCsvUpload = await this.prisma.client.campaignCsvUpload.findFirst({
      where: { campaignId },
      orderBy: { uploadedAt: "desc" }
    });
    if (!latestCsvUpload) throw new BadRequestException("lane_a_csv_upload_missing");

    const parseStatus = String(latestCsvUpload.parseStatus ?? "").toUpperCase();
    const parseAccepted = parseStatus.length === 0 || ["SUCCEEDED", "SUCCESS", "READY", "PARSED", "COMPLETED"].includes(parseStatus);
    if (!parseAccepted) throw new BadRequestException("lane_a_csv_parse_status_not_acceptable");

    const sourceRun = await this.prisma.client.candidateSourceRun.create({
      data: {
        campaignId,
        sourceLane: CandidateSourceLane.A,
        runType: SourceRunType.LAUNCH,
        status: SourceRunStatus.RUNNING,
        initiatedByUserId: context?.userId,
        diagnosticsJson: {
          llmModelUsed: this.modelSnapshot,
          executionPhase: "lane_a_normalization",
          csvUploadId: latestCsvUpload.id
        }
      }
    });
    const sourceRunId = this.asString(sourceRun.id) ?? "";

    const normalizationRun = await this.prisma.client.candidateNormalizationRun.create({
      data: {
        campaignId,
        candidateSourceRunId: sourceRunId,
        status: SourceRunStatus.RUNNING,
        diagnosticsJson: {
          laneSource: "A",
          llmModelUsed: this.modelSnapshot
        }
      }
    });
    const normalizationRunId = this.asString(normalizationRun.id) ?? "";

    try {
      const providerResult = await this.provider.normalize();
      const normalizedDtos: NormalizedCandidateDto[] = providerResult.outputs.map((row) =>
        normalizeCandidateInput({
          organizationName: row.organizationName,
          organizationDomain: row.organizationDomain,
          organizationWebsite: row.organizationWebsite,
          organizationGeography: row.organizationGeography,
          fullName: row.fullName,
          roleTitle: row.roleTitle,
          workEmail: row.workEmail,
          linkedInUrl: row.linkedInUrl,
          confidenceScore: row.confidenceScore,
          qualityMetadataJson: row.qualityMetadataJson ?? {},
          provenanceJson: row.provenanceJson ?? {},
            laneSource: CandidateSourceLane.A,
            sourceRunId,
            normalizationRunId
          })
      );

      if (providerResult.outputs.length > 0) {
        await this.prisma.client.rawCandidateInput.createMany({
          data: providerResult.outputs.map((row) => ({
            campaignId,
            candidateSourceRunId: sourceRunId,
            sourceLane: CandidateSourceLane.A,
            sourceRef: row.workEmail ?? row.organizationDomain ?? row.organizationWebsite ?? null,
            payloadJson: this.toJson({ ...row, model: this.modelSnapshot, evidence: row.rawEvidence ?? row.provenanceJson ?? null })
          }))
        });
      }

      const decisions = normalizedDtos.map((dto) => validateNormalizedCandidateForInsertion(dto));
      const normalizedCount = decisions.filter((d) => d.accepted).length;
      const rejectedCount = decisions.length - normalizedCount;
      const finalStatus = rejectedCount > 0 && normalizedCount > 0 ? SourceRunStatus.PARTIAL : SourceRunStatus.SUCCEEDED;

      await this.prisma.client.candidateNormalizationRun.update({
        where: { id: normalizationRunId },
        data: {
          status: finalStatus,
          totalInputs: providerResult.outputs.length,
          normalizedCount,
          rejectedCount,
          completedAt: new Date()
        }
      });

      await this.prisma.client.candidateSourceRun.update({
        where: { id: sourceRunId },
        data: {
          status: finalStatus,
          completedAt: new Date(),
          inputCount: providerResult.outputs.length,
          outputCount: normalizedCount
        }
      });

      return { sourceRunId, normalizationRunId, candidates: normalizedDtos, decisions };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "lane_a_provider_failed";
      await this.prisma.client.candidateNormalizationRun.update({
        where: { id: normalizationRunId },
        data: { status: SourceRunStatus.FAILED, completedAt: new Date(), diagnosticsJson: { error: errorMessage } }
      });
      await this.prisma.client.candidateSourceRun.update({
        where: { id: sourceRunId },
        data: { status: SourceRunStatus.FAILED, completedAt: new Date(), errorSummary: errorMessage }
      });
      throw error;
    }
  }
}

