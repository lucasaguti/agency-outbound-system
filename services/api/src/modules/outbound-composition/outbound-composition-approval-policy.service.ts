import { Injectable, Logger } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import type { CompositionContextEnvelope, OutboundCompositionMode } from "@repo/contracts";
import { prisma } from "@repo/db";

export type OutboundCompositionApprovalDecision = {
  approvalRequired: boolean;
  riskTriggerFlags: string[];
  decisionSource: string;
  computedAt: string;
  details: {
    guardrailFailureCount24h: number;
    validationFailureCount24h: number;
    guardrailFailureThreshold: number;
    validationFailureThreshold: number;
    incidentHoldDerived: boolean;
    promptScopePreviouslyApproved: boolean;
  };
};

@Injectable()
export class OutboundCompositionApprovalPolicyService {
  private readonly env = loadAppEnv();
  private readonly logger = new Logger(OutboundCompositionApprovalPolicyService.name);

  async evaluate(input: {
    campaignId: string;
    mode: OutboundCompositionMode;
    envelope: CompositionContextEnvelope;
    promptSnapshotHash: string;
    promptVersion: string;
    schemaVersion: string;
  }): Promise<OutboundCompositionApprovalDecision> {
    const computedAt = new Date().toISOString();
    const riskTriggerFlags = new Set<string>();

    if (input.mode === "LLM_HIGH_PERSONALIZATION") {
      riskTriggerFlags.add("high-personalization-mode");
    }

    const campaign = await prisma.campaign.findUnique({
      where: { id: input.campaignId },
      select: {
        compositionPolicy: true,
        requireHumanReviewForPremium: true,
        personalizationMode: true,
        maxPersonalizationDepth: true,
        status: true
      }
    });

    if (campaign?.requireHumanReviewForPremium || campaign?.compositionPolicy === "LLM_PREMIUM") {
      riskTriggerFlags.add("campaign-human-review-required");
    }

    const promptScopePreviouslyApproved =
      (await prisma.outboundCompositionRun.count({
        where: {
          campaignId: input.campaignId,
          promptVersion: input.promptVersion,
          schemaVersion: input.schemaVersion,
          compositionMode: input.mode,
          promptSnapshotHash: input.promptSnapshotHash,
          preExecutionStatus: "APPROVED_FOR_EXECUTION"
        }
      })) > 0;

    if (!promptScopePreviouslyApproved) {
      riskTriggerFlags.add("new-prompt-version-unapproved");
    }

    const lookbackHours = this.env.OUTBOUND_COMPOSITION_PREAPPROVAL_LOOKBACK_HOURS;
    const lookbackStart = new Date(Date.now() - lookbackHours * 60 * 60 * 1000);

    const recentRuns = await prisma.outboundCompositionRun.findMany({
      where: {
        campaignId: input.campaignId,
        createdAt: { gte: lookbackStart }
      },
      select: {
        reviewReason: true,
        fallbackReason: true,
        renderedArtifact: {
          select: {
            guardrailOutcome: true,
            compositionWarnings: true
          }
        }
      },
      take: 500,
      orderBy: [{ createdAt: "desc" }]
    });

    const guardrailFailureCount24h = recentRuns.filter((run) => {
      const guardrailOutcome = run.renderedArtifact?.guardrailOutcome ?? "";
      return typeof guardrailOutcome === "string" && guardrailOutcome.toLowerCase().includes("fail");
    }).length;

    const validationFailureCount24h = recentRuns.filter((run) => {
      const reviewReason = run.reviewReason ?? "";
      const fallbackReason = run.fallbackReason ?? "";
      const warnings = Array.isArray(run.renderedArtifact?.compositionWarnings)
        ? run.renderedArtifact?.compositionWarnings.map((entry) => String(entry)).join("|")
        : "";
      const combined = `${reviewReason}|${fallbackReason}|${warnings}`.toLowerCase();
      return combined.includes("validation") || combined.includes("structured_output") || combined.includes("schema");
    }).length;

    const guardrailFailureThreshold = this.env.OUTBOUND_COMPOSITION_PREAPPROVAL_GUARDRAIL_FAILURE_THRESHOLD;
    const validationFailureThreshold = this.env.OUTBOUND_COMPOSITION_PREAPPROVAL_VALIDATION_FAILURE_THRESHOLD;

    if (guardrailFailureCount24h >= guardrailFailureThreshold) {
      riskTriggerFlags.add("guardrail-failure-rate-elevated");
    }
    if (validationFailureCount24h >= validationFailureThreshold) {
      riskTriggerFlags.add("validation-failure-rate-elevated");
    }

    let incidentHoldDerived = false;
    try {
      const health = await prisma.eventLedgerEntry.findFirst({
        where: {
          entityType: "system_ops",
          eventType: "system.preflight.run_completed"
        },
        orderBy: [{ timestamp: "desc" }, { createdAt: "desc" }],
        select: {
          normalizedPayload: true
        }
      });

      const payload = (health?.normalizedPayload ?? {}) as Record<string, unknown>;
      const status = String(payload.status ?? "").toLowerCase();
      const reasonCodes = Array.isArray(payload.reasonCodes)
        ? payload.reasonCodes.map((entry) => String(entry).toLowerCase())
        : [];

      incidentHoldDerived =
        status === "degraded" ||
        status === "down" ||
        reasonCodes.some((code) => code.includes("composition") || code.includes("runtime_policy_violation"));

      if (incidentHoldDerived) {
        riskTriggerFlags.add("composition-incident-hold");
      }
    } catch (error) {
      this.logger.warn(
        `approval-policy incident hold derivation failed-open: ${error instanceof Error ? error.message : "unknown"}`
      );
    }

    const manualHold = this.env.APP_ENV === "production" && this.env.LLM_MODE === "mock";
    if (manualHold) {
      riskTriggerFlags.add("manual-approval-policy-hold");
    }

    const finalFlags = [...riskTriggerFlags].sort((a, b) => a.localeCompare(b));
    return {
      approvalRequired: finalFlags.length > 0,
      riskTriggerFlags: finalFlags,
      decisionSource: "outbound-composition-approval-policy.step85.v1",
      computedAt,
      details: {
        guardrailFailureCount24h,
        validationFailureCount24h,
        guardrailFailureThreshold,
        validationFailureThreshold,
        incidentHoldDerived,
        promptScopePreviouslyApproved
      }
    };
  }
}

