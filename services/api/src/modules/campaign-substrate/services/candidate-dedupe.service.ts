import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import type { NormalizedCandidateDto } from "../dto/normalized-candidate.dto";
import {
  computeCandidateDedupeFingerprint,
  validateNormalizedCandidateForInsertion
} from "../readiness/candidate-normalization-and-dedupe";

export type DedupeStage = "WITHIN_RUN" | "CROSS_POOL";
export type DedupeDecision = {
  candidate: NormalizedCandidateDto;
  fingerprint?: string;
  decision: "INSERT" | "REJECT" | "SUPPRESS";
  reasonCode: string;
  stage: DedupeStage;
};

@Injectable()
export class CandidateDedupeService {
  constructor(private readonly prisma: PrismaService) {}

  async resolveForCampaign(input: {
    campaignId: string;
    candidateSourceRunId?: string;
    candidates: NormalizedCandidateDto[];
  }): Promise<DedupeDecision[]> {
    const seen = new Set<string>();
    const results: DedupeDecision[] = [];

    for (const candidate of input.candidates) {
      const validation = validateNormalizedCandidateForInsertion(candidate);
      const fingerprint = validation.dedupeFingerprint ?? computeCandidateDedupeFingerprint(candidate);

      if (!validation.accepted || !fingerprint) {
        results.push({
          candidate,
          fingerprint,
          decision: "REJECT",
          reasonCode: validation.reasonCodes[0] ?? "dedupe_fingerprint_unavailable",
          stage: "WITHIN_RUN"
        });
        continue;
      }

      if (seen.has(fingerprint)) {
        results.push({
          candidate,
          fingerprint,
          decision: "REJECT",
          reasonCode: "within_run_duplicate",
          stage: "WITHIN_RUN"
        });
        continue;
      }
      seen.add(fingerprint);

      const existing = await this.prisma.client.outboundCandidate.findFirst({
        where: {
          campaignId: input.campaignId,
          dedupeFingerprint: fingerprint
        },
        select: { id: true }
      });

      if (existing) {
        results.push({
          candidate,
          fingerprint,
          decision: "SUPPRESS",
          reasonCode: "cross_pool_duplicate",
          stage: "CROSS_POOL"
        });
        continue;
      }

      results.push({
        candidate,
        fingerprint,
        decision: "INSERT",
        reasonCode: "first_clean_candidate",
        stage: "CROSS_POOL"
      });
    }

    await this.prisma.client.candidateDedupeDecision.createMany({
      data: results.map((row) => ({
        campaignId: input.campaignId,
        candidateSourceRunId: row.candidate.sourceRunId || input.candidateSourceRunId || "UNSET",
        sourceLane: row.candidate.laneSource,
        dedupeFingerprint: row.fingerprint ?? "unavailable",
        decision: row.decision,
        reasonCode: `${row.stage}:${row.reasonCode}`,
        decisionDetailsJson: {
          stage: row.stage,
          sourceRunId: row.candidate.sourceRunId,
          normalizationRunId: row.candidate.normalizationRunId ?? null
        }
      }))
    });

    return results;
  }
}

