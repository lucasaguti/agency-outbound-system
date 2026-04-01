import { Injectable } from "@nestjs/common";
import { prisma } from "@repo/db";

@Injectable()
export class ResearchRunDeduplicationService {
  async markDuplicateRuns(runId: string, inFlightGroupKey: string | null | undefined) {
    if (!inFlightGroupKey) {
      return null;
    }

    const duplicate = await prisma.researchRun.findFirst({
      where: {
        id: { not: runId },
        inFlightGroupKey,
        status: { in: ["QUEUED", "RUNNING", "COMPLETED", "REVIEW_REQUIRED"] }
      },
      orderBy: [{ createdAt: "asc" }]
    });

    if (!duplicate) {
      return null;
    }

    await prisma.researchRun.update({
      where: { id: runId },
      data: {
        duplicateOfResearchRunId: duplicate.id,
        reviewRecommendation: "DUPLICATE_REVIEW_REQUIRED"
      }
    });

    return duplicate;
  }
}

