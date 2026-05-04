import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { CandidateSourceLane, SourceRunStatus, SourceRunType } from "@repo/db";
import type { Prisma } from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import type { RequestContext } from "../../auth/session-auth.types";
import type { NormalizedCandidateDto } from "../dto/normalized-candidate.dto";
import {
  normalizeCandidateInput,
  validateLaneSourceReadiness,
  validateNormalizedCandidateForInsertion
} from "../readiness/candidate-normalization-and-dedupe";

type WebIdentificationProviderResult = {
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
  diagnostics?: Record<string, unknown>;
};

type LaneBWebIdentificationProvider = {
  identify(input: {
    campaignId: string;
    discoveryConfigId: string;
    laneMode: "B" | "DUAL";
    model: string;
  }): Promise<WebIdentificationProviderResult>;
};

@Injectable()
class SeamOnlyLaneBWebIdentificationProvider implements LaneBWebIdentificationProvider {
  async identify(_input: {
    campaignId: string;
    discoveryConfigId: string;
    laneMode: "B" | "DUAL";
    model: string;
  }): Promise<WebIdentificationProviderResult> {
    throw new BadRequestException("lane_b_provider_capability_unavailable: web identification adapter seam exists but no production adapter is wired");
  }
}

@Injectable()
export class LaneBIdentificationService {
  private readonly modelSnapshot = "gpt-5.4";

  private toJson(value: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(value ?? {})) as Prisma.InputJsonValue;
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly provider: SeamOnlyLaneBWebIdentificationProvider
  ) {}

  async runLaunchIdentification(campaignId: string, context: RequestContext | undefined) {
    return this.runIdentification({ campaignId, context, runType: SourceRunType.LAUNCH, requestedCandidateCount: undefined });
  }

  async runWeeklyReplenishmentIdentification(input: {
    campaignId: string;
    requestedCandidateCount: number;
    context?: RequestContext;
  }) {
    return this.runIdentification({
      campaignId: input.campaignId,
      context: input.context,
      runType: SourceRunType.WEEKLY_REPLENISHMENT,
      requestedCandidateCount: input.requestedCandidateCount
    });
  }

  private async runIdentification(input: {
    campaignId: string;
    context: RequestContext | undefined;
    runType: SourceRunType;
    requestedCandidateCount?: number;
  }) {
    const campaign = await this.prisma.client.campaign.findUnique({ where: { id: input.campaignId } });
    if (!campaign) throw new NotFoundException("Campaign not found");

    const laneMode = (campaign.laneMode as "B" | "DUAL" | "A" | null) ?? null;
    if (laneMode !== "B" && laneMode !== "DUAL") {
      throw new BadRequestException("Lane B identification is only allowed for lane B or DUAL campaigns");
    }

    const [discoveryConfig, providerCapability] = await Promise.all([
      this.prisma.client.campaignCandidateDiscoveryConfig.findFirst({ where: { campaignId: input.campaignId }, orderBy: { updatedAt: "desc" } }),
      this.prisma.client.providerCapabilityState.findUnique({ where: { providerKey: "OPENAI" } })
    ]);

    const readiness = validateLaneSourceReadiness({
      campaignStatus: campaign.status,
      laneMode,
      discoveryConfigPresent: Boolean(discoveryConfig),
      openAiConfigured: Boolean(providerCapability?.isConfigured && providerCapability?.isEnabled),
      openAiWebSearchEnabled: Boolean(providerCapability?.webSearchEnabled)
    });
    const laneBReadiness = readiness.find((row) => row.lane === CandidateSourceLane.B);
    if (!laneBReadiness?.valid) {
      throw new BadRequestException(`lane_b_not_ready:${(laneBReadiness?.reasonCodes ?? []).join(",")}`);
    }
    if (!discoveryConfig) {
      throw new BadRequestException("lane_b_discovery_config_missing");
    }

    const sourceRun = await this.prisma.client.candidateSourceRun.create({
      data: {
        campaignId: input.campaignId,
        sourceLane: CandidateSourceLane.B,
        runType: input.runType,
        status: SourceRunStatus.RUNNING,
        initiatedByUserId: input.context?.userId,
        diagnosticsJson: {
          llmModelUsed: this.modelSnapshot,
          webSearchEnabledSnapshot: true,
          requestedCandidateCount: input.requestedCandidateCount,
          executionPhase: "lane_b_identification"
        }
      }
    });

    const normalizationRun = await this.prisma.client.candidateNormalizationRun.create({
        data: {
          campaignId: input.campaignId,
          candidateSourceRunId: sourceRun.id,
        status: SourceRunStatus.RUNNING,
        diagnosticsJson: {
          laneSource: "B",
          llmModelUsed: this.modelSnapshot
        }
      }
    });

    try {
      const providerResult = await this.provider.identify({
        campaignId: input.campaignId,
        discoveryConfigId: discoveryConfig.id,
        laneMode,
        model: this.modelSnapshot
      });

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
          laneSource: CandidateSourceLane.B,
          sourceRunId: sourceRun.id,
          normalizationRunId: normalizationRun.id
        })
      );

      if (providerResult.outputs.length > 0) {
        await this.prisma.client.rawCandidateInput.createMany({
          data: providerResult.outputs.map((row) => ({
            campaignId: input.campaignId,
            candidateSourceRunId: sourceRun.id,
            sourceLane: CandidateSourceLane.B,
            sourceRef: row.organizationWebsite ?? row.linkedInUrl ?? row.workEmail ?? null,
            payloadJson: this.toJson({
              ...row,
              model: this.modelSnapshot,
              evidence: row.rawEvidence ?? row.provenanceJson ?? null
            })
          }))
        });
      }

      const decisions = normalizedDtos.map((dto) => validateNormalizedCandidateForInsertion(dto));
      const normalizedCount = decisions.filter((d) => d.accepted).length;
      const rejectedCount = decisions.length - normalizedCount;
      const finalStatus = rejectedCount > 0 && normalizedCount > 0 ? SourceRunStatus.PARTIAL : SourceRunStatus.SUCCEEDED;

      await this.prisma.client.candidateNormalizationRun.update({
        where: { id: normalizationRun.id },
        data: {
          status: finalStatus,
          totalInputs: providerResult.outputs.length,
          normalizedCount,
          rejectedCount,
          completedAt: new Date(),
          diagnosticsJson: {
            laneSource: "B",
            llmModelUsed: this.modelSnapshot,
            providerDiagnostics: this.toJson(providerResult.diagnostics ?? null),
            decisionSummary: {
              accepted: normalizedCount,
              rejected: rejectedCount
            }
          }
        }
      });

      await this.prisma.client.candidateSourceRun.update({
        where: { id: sourceRun.id },
        data: {
          status: finalStatus,
          completedAt: new Date(),
          inputCount: providerResult.outputs.length,
          outputCount: normalizedCount,
          diagnosticsJson: {
            llmModelUsed: this.modelSnapshot,
            webSearchEnabledSnapshot: true,
            normalizationRunId: normalizationRun.id,
            decisionSummary: {
              accepted: normalizedCount,
              rejected: rejectedCount
            }
          }
        }
      });

      return {
        sourceRunId: sourceRun.id,
        normalizationRunId: normalizationRun.id,
        candidates: normalizedDtos,
        decisions
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "lane_b_provider_failed";
      await this.prisma.client.candidateNormalizationRun.update({
        where: { id: normalizationRun.id },
        data: {
          status: SourceRunStatus.FAILED,
          completedAt: new Date(),
          diagnosticsJson: {
            laneSource: "B",
            llmModelUsed: this.modelSnapshot,
            error: errorMessage
          }
        }
      });
      await this.prisma.client.candidateSourceRun.update({
        where: { id: sourceRun.id },
        data: {
          status: SourceRunStatus.FAILED,
          completedAt: new Date(),
          errorSummary: errorMessage,
          diagnosticsJson: {
            llmModelUsed: this.modelSnapshot,
            webSearchEnabledSnapshot: true,
            error: errorMessage
          }
        }
      });
      throw error;
    }
  }
}

export { SeamOnlyLaneBWebIdentificationProvider };

