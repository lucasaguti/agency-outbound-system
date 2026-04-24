import { Injectable, NotFoundException } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import { prisma } from "@repo/db";

export type LeadMaterializationSurface = "SANDBOX" | "LIVE_LAUNCH";

export type LeadMaterializationPolicy = {
  autoMaterializationEnabled: boolean;
  allowedSurfaces: LeadMaterializationSurface[];
  maxMaterializedLeadsPerRun: number;
  minSendabilityScore: number;
  minConfidenceScore: number;
  requireHumanReviewAboveRiskThreshold: boolean;
};

export type LeadMaterializationPolicySnapshot = LeadMaterializationPolicy & {
  evaluatedAt: string;
};

export type LeadMaterializationDecision = {
  allowCanonicalMaterialization: boolean;
  allowProjectedLeads: boolean;
  reasonCodes: string[];
};

export type LeadMaterializationInput = {
  campaignId: string;
  surface: LeadMaterializationSurface;
  leadSourceMode?: string;
  requestedLimits?: {
    maxLeads?: number;
  };
  sourcingPolicySnapshot?: Record<string, unknown>;
  requestedBy?: string | null;
};

export type LeadMaterializationOutput = {
  materializationRunId: string;
  materializationStatus: "COMPLETED_CANONICAL" | "COMPLETED_PROJECTED" | "BLOCKED" | "FAILED";
  preparedLeadCount: number;
  canonicalContactIds: string[];
  projectedLeadCount: number;
  projectedLeads: Array<Record<string, unknown>>;
  provenanceSummary: Record<string, unknown>;
  qualityGateSummary: Record<string, unknown>;
  reasonCodes: string[];
  policySnapshot: LeadMaterializationPolicySnapshot;
};

export type LeadMaterializationSourcePath =
  | "IMPORTED"
  | "DISCOVERY"
  | "RESEARCH_MATERIALIZED_AT_START"
  | "SYNTHETIC_INPUT";

type LeadMaterializationEnvShape = {
  AUTO_MATERIALIZATION_ENABLED: boolean;
  AUTO_MATERIALIZATION_ALLOWED_SURFACES: string;
  MAX_MATERIALIZED_LEADS_PER_RUN: number;
  MIN_SENDABILITY_SCORE: number;
  MIN_CONFIDENCE_SCORE: number;
  REQUIRE_HUMAN_REVIEW_ABOVE_RISK_THRESHOLD: boolean;
};

@Injectable()
export class LeadMaterializationService {
  private readonly env = loadAppEnv() as unknown as LeadMaterializationEnvShape;

  async materializeForExecution(input: LeadMaterializationInput): Promise<LeadMaterializationOutput> {
    const campaign = await prisma.campaign.findUnique({
      where: { id: input.campaignId },
      select: { id: true, clientId: true }
    });

    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    const policySnapshot = this.buildPolicySnapshot();
    const decision = this.buildDecision(policySnapshot, input.surface);
    const cappedLimit = Math.max(
      1,
      Math.min(
        Number(input.requestedLimits?.maxLeads ?? policySnapshot.maxMaterializedLeadsPerRun),
        policySnapshot.maxMaterializedLeadsPerRun
      )
    );

    if (!decision.allowCanonicalMaterialization) {
      const blockedReasonCodes = decision.reasonCodes.length > 0 ? decision.reasonCodes : ["materialization_not_allowed"]; 
      return this.persistRunAndReturn({
        campaignId: campaign.id,
        surface: input.surface,
        status: "BLOCKED",
        requestedBy: input.requestedBy ?? null,
        reasonCodes: blockedReasonCodes,
        policySnapshot,
        provenanceSummary: {
          canonicalCandidatesConsidered: 0,
          projectedCandidatesConsidered: 0,
          source: "lead_materialization_service"
        },
        qualityGateSummary: {
          minSendabilityScore: policySnapshot.minSendabilityScore,
          minConfidenceScore: policySnapshot.minConfidenceScore,
          requireHumanReviewAboveRiskThreshold: policySnapshot.requireHumanReviewAboveRiskThreshold,
          evaluatedLeadCount: 0
        },
        canonicalContactIds: [],
        projectedLeads: []
      });
    }

    const canonicalRows = await prisma.contact.findMany({
      where: {
        ...(campaign.clientId ? { clientId: campaign.clientId } : {}),
        sendableStatus: "SENDABLE",
        confidenceScore: {
          gte: policySnapshot.minConfidenceScore
        }
      },
      select: {
        id: true,
        sendableStatus: true,
        confidenceScore: true,
        sourceProvenance: true
      },
      orderBy: [{ updatedAt: "desc" }],
      take: cappedLimit
    });

    if (canonicalRows.length > 0) {
      const canonicalContactIds = canonicalRows.map((row) => String(row.id));
      return this.persistRunAndReturn({
        campaignId: campaign.id,
        surface: input.surface,
        status: "COMPLETED_CANONICAL",
        requestedBy: input.requestedBy ?? null,
        reasonCodes: [],
        policySnapshot,
        provenanceSummary: {
          canonicalCandidatesConsidered: canonicalRows.length,
          projectedCandidatesConsidered: 0,
          source: "canonical_contact"
        },
        qualityGateSummary: {
          minSendabilityScore: policySnapshot.minSendabilityScore,
          minConfidenceScore: policySnapshot.minConfidenceScore,
          requireHumanReviewAboveRiskThreshold: policySnapshot.requireHumanReviewAboveRiskThreshold,
          passedCanonicalCount: canonicalRows.length
        },
        canonicalContactIds,
        projectedLeads: [],
        items: canonicalRows.map((row) => ({
          contactId: row.id,
          sourcePath: "IMPORTED",
          confidence: typeof row.confidenceScore === "number" ? row.confidenceScore : null,
          sendabilityStatus: String(row.sendableStatus ?? "SENDABLE"),
          provenanceJson: row.sourceProvenance ?? null
        }))
      });
    }

    if (!decision.allowProjectedLeads) {
      return this.persistRunAndReturn({
        campaignId: campaign.id,
        surface: input.surface,
        status: "BLOCKED",
        requestedBy: input.requestedBy ?? null,
        reasonCodes: ["no_canonical_contacts_available"],
        policySnapshot,
        provenanceSummary: {
          canonicalCandidatesConsidered: 0,
          projectedCandidatesConsidered: 0,
          source: "lead_materialization_service"
        },
        qualityGateSummary: {
          minSendabilityScore: policySnapshot.minSendabilityScore,
          minConfidenceScore: policySnapshot.minConfidenceScore,
          requireHumanReviewAboveRiskThreshold: policySnapshot.requireHumanReviewAboveRiskThreshold,
          blockedReason: "live_launch_requires_canonical_contacts"
        },
        canonicalContactIds: [],
        projectedLeads: []
      });
    }

    const hypothesisRows = await prisma.contactHypothesis.findMany({
      where: {
        campaignId: campaign.id,
        ...(campaign.clientId ? { clientId: campaign.clientId } : {}),
        canonicalContactId: null,
        email: { not: null }
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        title: true,
        location: true,
        confidence: true,
        reviewRequiredReason: true,
        evidenceBundle: true
      },
      orderBy: [{ updatedAt: "desc" }],
      take: Math.max(cappedLimit * 2, cappedLimit)
    });

    const projectedFiltered = hypothesisRows
      .filter((row) => (typeof row.confidence === "number" ? row.confidence : 0) >= policySnapshot.minConfidenceScore)
      .filter((row) =>
        policySnapshot.requireHumanReviewAboveRiskThreshold ? !row.reviewRequiredReason : true
      )
      .slice(0, cappedLimit);

    if (projectedFiltered.length === 0) {
      return this.persistRunAndReturn({
        campaignId: campaign.id,
        surface: input.surface,
        status: "BLOCKED",
        requestedBy: input.requestedBy ?? null,
        reasonCodes: ["no_projected_leads_after_policy_gates"],
        policySnapshot,
        provenanceSummary: {
          canonicalCandidatesConsidered: 0,
          projectedCandidatesConsidered: hypothesisRows.length,
          source: "contact_hypothesis"
        },
        qualityGateSummary: {
          minSendabilityScore: policySnapshot.minSendabilityScore,
          minConfidenceScore: policySnapshot.minConfidenceScore,
          requireHumanReviewAboveRiskThreshold: policySnapshot.requireHumanReviewAboveRiskThreshold,
          blockedForConfidenceCount: hypothesisRows.filter(
            (row) => (typeof row.confidence === "number" ? row.confidence : 0) < policySnapshot.minConfidenceScore
          ).length,
          blockedForRiskReviewCount: hypothesisRows.filter((row) => !!row.reviewRequiredReason).length
        },
        canonicalContactIds: [],
        projectedLeads: []
      });
    }

    const projectedLeads = projectedFiltered.map((row) => ({
      sourceType: "PROJECTED_MATERIALIZED",
      sourcePath: "RESEARCH_MATERIALIZED_AT_START",
      lineage: "MATERIALIZED_AT_START",
      hypothesisId: row.id,
      firstName: row.firstName,
      lastName: row.lastName,
      email: row.email,
      title: row.title,
      location: row.location,
      confidence: row.confidence,
      provenanceJson: row.evidenceBundle ?? null,
      sandboxProjectionOnly: true
    }));

    return this.persistRunAndReturn({
      campaignId: campaign.id,
      surface: input.surface,
      status: "COMPLETED_PROJECTED",
      requestedBy: input.requestedBy ?? null,
      reasonCodes: ["sandbox_projected_leads_used"],
      policySnapshot,
      provenanceSummary: {
        canonicalCandidatesConsidered: 0,
        projectedCandidatesConsidered: hypothesisRows.length,
        source: "contact_hypothesis"
      },
      qualityGateSummary: {
        minSendabilityScore: policySnapshot.minSendabilityScore,
        minConfidenceScore: policySnapshot.minConfidenceScore,
        requireHumanReviewAboveRiskThreshold: policySnapshot.requireHumanReviewAboveRiskThreshold,
        passedProjectedCount: projectedLeads.length
      },
      canonicalContactIds: [],
      projectedLeads,
      items: projectedFiltered.map((row) => ({
        contactId: null,
        sourcePath: "RESEARCH_MATERIALIZED_AT_START",
        confidence: typeof row.confidence === "number" ? row.confidence : null,
        sendabilityStatus: "PROJECTED_SANDBOX_ONLY",
        provenanceJson: row.evidenceBundle ?? null
      }))
    });
  }

  private buildPolicySnapshot(): LeadMaterializationPolicySnapshot {
    return {
      autoMaterializationEnabled: Boolean(this.env.AUTO_MATERIALIZATION_ENABLED),
      allowedSurfaces: this.readAllowedSurfaces(),
      maxMaterializedLeadsPerRun: Number(this.env.MAX_MATERIALIZED_LEADS_PER_RUN ?? 150),
      minSendabilityScore: Number(this.env.MIN_SENDABILITY_SCORE ?? 0.7),
      minConfidenceScore: Number(this.env.MIN_CONFIDENCE_SCORE ?? 0.65),
      requireHumanReviewAboveRiskThreshold: Boolean(this.env.REQUIRE_HUMAN_REVIEW_ABOVE_RISK_THRESHOLD),
      evaluatedAt: new Date().toISOString()
    };
  }

  private buildDecision(
    policySnapshot: LeadMaterializationPolicySnapshot,
    surface: LeadMaterializationSurface
  ): LeadMaterializationDecision {
    const reasonCodes: string[] = [];
    if (!policySnapshot.autoMaterializationEnabled) {
      reasonCodes.push("auto_materialization_disabled");
    }
    if (!policySnapshot.allowedSurfaces.includes(surface)) {
      reasonCodes.push("surface_not_allowed");
    }

    return {
      allowCanonicalMaterialization: reasonCodes.length === 0,
      allowProjectedLeads: reasonCodes.length === 0 && surface === "SANDBOX",
      reasonCodes
    };
  }

  private readAllowedSurfaces(): LeadMaterializationSurface[] {
    const raw = String(this.env.AUTO_MATERIALIZATION_ALLOWED_SURFACES ?? "SANDBOX,LIVE_LAUNCH");
    const parsed = raw
      .split(",")
      .map((token) => token.trim().toUpperCase())
      .filter((token) => token === "SANDBOX" || token === "LIVE_LAUNCH") as LeadMaterializationSurface[];
    return parsed.length > 0 ? parsed : ["SANDBOX", "LIVE_LAUNCH"];
  }

  private async persistRunAndReturn(input: {
    campaignId: string;
    surface: LeadMaterializationSurface;
    status: "COMPLETED_CANONICAL" | "COMPLETED_PROJECTED" | "BLOCKED" | "FAILED";
    requestedBy: string | null;
    reasonCodes: string[];
    policySnapshot: LeadMaterializationPolicySnapshot;
    provenanceSummary: Record<string, unknown>;
    qualityGateSummary: Record<string, unknown>;
    canonicalContactIds: string[];
    projectedLeads: Array<Record<string, unknown>>;
    items?: Array<{
      contactId: string | null;
      sourcePath: string;
      confidence: number | null;
      sendabilityStatus: string | null;
      provenanceJson: unknown;
    }>;
  }): Promise<LeadMaterializationOutput> {
    const run = await (prisma as any).leadMaterializationRun.create({
      data: {
        campaignId: input.campaignId,
        surface: input.surface,
        status: input.status,
        requestedBy: input.requestedBy,
        reasonCodes: input.reasonCodes,
        policySnapshot: input.policySnapshot,
        provenanceSummary: input.provenanceSummary,
        qualityGateSummary: input.qualityGateSummary,
        items: {
          create: (input.items ?? []).map((row) => ({
            contactId: row.contactId,
            sourcePath: row.sourcePath,
            confidence: row.confidence,
            sendabilityStatus: row.sendabilityStatus,
            provenanceJson: row.provenanceJson
          }))
        }
      }
    });

    return {
      materializationRunId: String(run.id),
      materializationStatus: input.status,
      preparedLeadCount: input.canonicalContactIds.length + input.projectedLeads.length,
      canonicalContactIds: input.canonicalContactIds,
      projectedLeadCount: input.projectedLeads.length,
      projectedLeads: input.projectedLeads,
      provenanceSummary: input.provenanceSummary,
      qualityGateSummary: input.qualityGateSummary,
      reasonCodes: input.reasonCodes,
      policySnapshot: input.policySnapshot
    };
  }
}

