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

  private asString(value: unknown): string | undefined {
    return typeof value === "string" && value.trim().length > 0 ? value : undefined;
  }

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
      campaignStatus: this.asString(campaign.status) ?? null,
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

    const sourceRunId = this.asString(sourceRun.id);
    if (!sourceRunId) {
      throw new BadRequestException("lane_b_source_run_id_unavailable");
    }

    const normalizationRun = await this.prisma.client.candidateNormalizationRun.create({
      data: {
        campaignId: input.campaignId,
        candidateSourceRunId: sourceRunId,
        status: SourceRunStatus.RUNNING,
        diagnosticsJson: {
          laneSource: "B",
          llmModelUsed: this.modelSnapshot
        }
      }
    });

    const normalizationRunId = this.asString(normalizationRun.id);
    if (!normalizationRunId) {
      throw new BadRequestException("lane_b_normalization_run_id_unavailable");
    }

    const discoveryConfigId = this.asString(discoveryConfig.id);
    if (!discoveryConfigId) {
      throw new BadRequestException("lane_b_discovery_config_id_missing");
    }

    try {
      const providerResult = await this.provider.identify({
        campaignId: input.campaignId,
        discoveryConfigId,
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
          sourceRunId,
          normalizationRunId
        })
      );

      if (providerResult.outputs.length > 0) {
        await this.prisma.client.rawCandidateInput.createMany({
          data: providerResult.outputs.map((row) => ({
            campaignId: input.campaignId,
            candidateSourceRunId: sourceRunId,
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
        where: { id: normalizationRunId },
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
        where: { id: sourceRunId },
        data: {
          status: finalStatus,
          completedAt: new Date(),
          inputCount: providerResult.outputs.length,
          outputCount: normalizedCount,
          diagnosticsJson: {
            llmModelUsed: this.modelSnapshot,
            webSearchEnabledSnapshot: true,
            normalizationRunId,
            decisionSummary: {
              accepted: normalizedCount,
              rejected: rejectedCount
            }
          }
        }
      });

      return {
        sourceRunId,
        normalizationRunId,
        candidates: normalizedDtos,
        decisions
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "lane_b_provider_failed";
      await this.prisma.client.candidateNormalizationRun.update({
        where: { id: normalizationRunId },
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
        where: { id: sourceRunId },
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

