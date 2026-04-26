import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { prisma } from "@repo/db";
import { createHash } from "node:crypto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CampaignsService } from "../campaigns/campaigns.service";
import { LeadMaterializationService } from "../lead-materialization/lead-materialization.service";
import type { CreateCampaignSandboxSessionDto } from "./dto/create-campaign-sandbox-session.dto";
import type { StartCampaignSandboxSessionDto } from "./dto/start-campaign-sandbox-session.dto";

type SandboxSessionView = Record<string, unknown>;
type CampaignSandboxModeValue = "IMMEDIATE" | "ACCELERATED" | "STEP_THROUGH";
type CampaignSandboxLeadSourceModeValue = "REAL_SAMPLE" | "SYNTHETIC" | "MANUAL_SELECTION" | "MIXED";
type CampaignSandboxSessionStatusValue = "CREATED" | "RUNNING" | "COMPLETED" | "CANCELED" | "FAILED";
type CampaignSandboxDispatchModeValue = "NO_DISPATCH";
type PreparedSandboxLead = {
  contactId: string | null;
  accountId: string | null;
  sourceType: "REAL_SAMPLE" | "MANUAL_SELECTION" | "SYNTHETIC" | "PROJECTED_MATERIALIZED";
  lineage: "PREEXISTING_CANONICAL" | "MATERIALIZED_AT_START";
  sourcePath: "IMPORTED" | "DISCOVERY" | "RESEARCH_MATERIALIZED_AT_START" | "SYNTHETIC_INPUT";
  leadJson: Record<string, unknown>;
};

const SANDBOX_SESSION_STATUS_CREATED: CampaignSandboxSessionStatusValue = "CREATED";
const SANDBOX_SESSION_STATUS_RUNNING: CampaignSandboxSessionStatusValue = "RUNNING";
const SANDBOX_DISPATCH_MODE_NO_DISPATCH: CampaignSandboxDispatchModeValue = "NO_DISPATCH";
const SANDBOX_MODE_IMMEDIATE: CampaignSandboxModeValue = "IMMEDIATE";
const SANDBOX_LEAD_SOURCE_REAL_SAMPLE: CampaignSandboxLeadSourceModeValue = "REAL_SAMPLE";
const SANDBOX_POLICY_CONTRACT_VERSION = "sandbox-authority-contract.v1.5";
const REAL_SAMPLE_LIMIT = 50;
const MANUAL_SELECTION_LIMIT = 100;
const SYNTHETIC_LIMIT = 100;
const MIXED_TOTAL_LIMIT = 150;

@Injectable()
export class CampaignSandboxService {
  constructor(
    private readonly campaignsService: CampaignsService,
    private readonly leadMaterializationService: LeadMaterializationService
  ) {}

  async listSessions(input: { campaignId?: string; limit?: number }, context: TenantRequestContext): Promise<SandboxSessionView[]> {
    const parsedLimit = Math.max(1, Math.min(input.limit ?? 25, 100));
    const campaignId = input.campaignId?.trim();

    if (campaignId) {
      const campaign = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { clientId: true } });
      if (!campaign) {
        throw new NotFoundException("Campaign not found");
      }
      this.assertClientReadable(campaign.clientId, context);
    }

    const rows = await (prisma as any).campaignSandboxSession.findMany({
      where: campaignId ? { campaignId } : undefined,
      orderBy: [{ createdAt: "desc" }],
      take: parsedLimit,
      include: {
        campaign: {
          select: { id: true, clientId: true, campaignName: true, status: true }
        }
      }
    });

    rows.forEach((row: any) => this.assertClientReadable(row.campaign.clientId, context));
    return rows.map((row: any) => this.toView(row));
  }

  async getSession(sessionId: string, context: TenantRequestContext): Promise<SandboxSessionView> {
    const session = await (prisma as any).campaignSandboxSession.findUnique({
      where: { id: sessionId },
      include: {
        campaign: {
          select: { id: true, clientId: true, campaignName: true, status: true }
        },
        leads: true,
        artifacts: true,
        events: true,
        reviews: true,
        queueStates: true
      }
    });

    if (!session) {
      throw new NotFoundException("Campaign sandbox session not found");
    }

    this.assertClientReadable(session.campaign.clientId, context);
    return this.toView(session);
  }

  async createSession(dto: CreateCampaignSandboxSessionDto, context: TenantRequestContext): Promise<SandboxSessionView> {
    const campaignId = dto.campaignId?.trim();
    if (!campaignId) {
      throw new BadRequestException("campaignId is required");
    }

    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: {
        clientProfile: true,
        playbookVersion: true,
        offerProfile: true,
        sequencePreset: true
      }
    });

    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    this.assertClientReadable(campaign.clientId, context);

    const snapshot = this.buildCampaignSnapshot(campaign);
    const campaignSnapshotHash = this.computeSnapshotHash(snapshot);

    const created = await (prisma as any).campaignSandboxSession.create({
      data: {
        campaignId,
        campaignSnapshotHash,
        campaignSnapshotJson: snapshot,
        createdBy: context.principalId ?? context.principalEmail ?? null,
        status: SANDBOX_SESSION_STATUS_CREATED,
        mode: (dto.mode ?? SANDBOX_MODE_IMMEDIATE) as CampaignSandboxModeValue,
        leadSourceMode: (dto.leadSourceMode ?? SANDBOX_LEAD_SOURCE_REAL_SAMPLE) as CampaignSandboxLeadSourceModeValue,
        dispatchMode: SANDBOX_DISPATCH_MODE_NO_DISPATCH,
        notes: dto.notes,
        comparisonBaselineSessionId: dto.comparisonBaselineSessionId
      }
    });

    await (prisma as any).campaignSandboxEvent.create({
      data: {
        sessionId: created.id,
        eventType: "campaign_sandbox_session_created",
        payload: {
          campaignId,
          campaignSnapshotHash,
          mode: created.mode,
          leadSourceMode: created.leadSourceMode,
          dispatchMode: created.dispatchMode
        }
      }
    });

    await (prisma as any).campaignSandboxQueueState.create({
      data: {
        sessionId: created.id,
        queueKey: "sandbox.no-dispatch",
        stateJson: {
          dispatchMode: SANDBOX_DISPATCH_MODE_NO_DISPATCH,
          status: "QUEUED"
        }
      }
    });

    return this.getSession(created.id, context);
  }

  async startSession(
    sessionId: string,
    dto: StartCampaignSandboxSessionDto,
    context: TenantRequestContext
  ): Promise<SandboxSessionView> {
    const session = await (prisma as any).campaignSandboxSession.findUnique({
      where: { id: sessionId },
      include: {
        campaign: {
          include: {
            sequencePreset: true
          }
        }
      }
    });

    if (!session) {
      throw new NotFoundException("Campaign sandbox session not found");
    }

    this.assertClientReadable(session.campaign.clientId, context);
    // v1.5 sandbox policy normalization: sandbox remains advisory-only rehearsal (NO_DISPATCH)
    // for both BUSINESS and AGENCY campaigns, while launch authority remains live-lifecycle only.
    const authorityContract = this.buildSandboxAuthorityContract(session);
    const dependencySnapshotContext = this.buildDependencySnapshotContext(session, authorityContract);

    if (["COMPLETED", "CANCELED", "FAILED"].includes(String(session.status))) {
      throw new BadRequestException("Sandbox session cannot be started from terminal status");
    }

    const launchChecks = await this.campaignsService.runLaunchChecks(String(session.campaignId));

    if (!launchChecks.passed) {
      const blockedAt = new Date();
      await (prisma as any).$transaction([
        (prisma as any).campaignSandboxSession.update({
          where: { id: sessionId },
          data: {
            status: "FAILED",
            updatedAt: blockedAt
          }
        }),
        (prisma as any).campaignSandboxArtifact.createMany({
          data: [
            {
              sessionId,
              artifactType: "sandbox.launch-checks",
              payload: launchChecks
            },
            {
              sessionId,
              artifactType: "sandbox.launch-checks.failed-summary",
              payload: this.buildFailedLaunchChecksSummary(launchChecks)
            },
            {
              sessionId,
              artifactType: "sandbox.runtime.dependency-snapshot-context",
              payload: dependencySnapshotContext
            },
            {
              sessionId,
              artifactType: "sandbox.runtime.queue-transition-timeline",
              payload: {
                transitions: [
                  {
                    state: "QUEUED",
                    at: blockedAt.toISOString(),
                    queueKey: "sandbox.execution-clock"
                  },
                  {
                    state: "BLOCKED_BY_LAUNCH_CHECKS",
                    at: blockedAt.toISOString(),
                    queueKey: "sandbox.execution-clock"
                  }
                ]
              }
            }
          ]
        }),
        (prisma as any).campaignSandboxEvent.create({
          data: {
            sessionId,
            eventType: "campaign_sandbox_launch_checks_failed",
            payload: {
              ...this.buildFailedLaunchChecksSummary(launchChecks),
              authorityContract,
              dependencySnapshotContext
            }
          }
        }),
        (prisma as any).campaignSandboxQueueState.create({
          data: {
            sessionId,
            queueKey: "sandbox.execution-clock",
            stateJson: {
              status: "BLOCKED_BY_LAUNCH_CHECKS",
              dispatchMode: SANDBOX_DISPATCH_MODE_NO_DISPATCH,
              reasonCodes: this.buildFailedLaunchChecksSummary(launchChecks).failedCheckKeys,
              observedAt: blockedAt.toISOString()
            }
          }
        })
      ]);

      return this.getSession(sessionId, context);
    }

    const prepared = await this.prepareRuntimeInputs(session, dto);
    const materialization =
      prepared.length === 0
        ? await this.leadMaterializationService.materializeForExecution({
            campaignId: String(session.campaignId),
            surface: "SANDBOX",
            leadSourceMode: String(session.leadSourceMode ?? "REAL_SAMPLE"),
            requestedLimits: {
              maxLeads: Number(dto.realSampleLimit ?? REAL_SAMPLE_LIMIT)
            },
            sourcingPolicySnapshot: {
              leadSourceMode: String(session.leadSourceMode ?? "REAL_SAMPLE"),
              dispatchMode: SANDBOX_DISPATCH_MODE_NO_DISPATCH,
              startReason: dto.startReason ?? null
            },
            requestedBy: context.principalId ?? context.principalEmail ?? null
          })
        : null;

    if (materialization?.projectedLeads?.length) {
      materialization.projectedLeads.forEach((row, index) => {
        prepared.push({
          contactId: null,
          accountId: null,
          sourceType: "PROJECTED_MATERIALIZED",
          lineage: "MATERIALIZED_AT_START",
          sourcePath: "RESEARCH_MATERIALIZED_AT_START",
          leadJson: {
            sourceType: "PROJECTED_MATERIALIZED",
            projectedLeadKey: `projected-${index + 1}`,
            lineage: "MATERIALIZED_AT_START",
            sourcePath: "RESEARCH_MATERIALIZED_AT_START",
            payload: row,
            materializationRunId: materialization.materializationRunId,
            sandboxProjectionOnly: true
          }
        });
      });
    }

    if (materialization?.canonicalContactIds?.length) {
      const canonicalRows = await prisma.contact.findMany({
        where: {
          id: { in: materialization.canonicalContactIds },
          ...(session.campaign.clientId ? { clientId: session.campaign.clientId } : {})
        },
        select: {
          id: true,
          accountId: true,
          clientId: true,
          firstName: true,
          lastName: true,
          email: true,
          title: true,
          location: true,
          buyerRoleClassification: true,
          sendableStatus: true
        },
        take: REAL_SAMPLE_LIMIT
      });

      canonicalRows.forEach((row) => {
        prepared.push({
          contactId: row.id,
          accountId: row.accountId,
          sourceType: "REAL_SAMPLE",
          lineage: "MATERIALIZED_AT_START",
          sourcePath: "IMPORTED",
          leadJson: {
            sourceType: "MATERIALIZED_CANONICAL",
            lineage: "MATERIALIZED_AT_START",
            sourcePath: "IMPORTED",
            contactId: row.id,
            accountId: row.accountId,
            clientId: row.clientId,
            firstName: row.firstName,
            lastName: row.lastName,
            email: row.email,
            title: row.title,
            location: row.location,
            buyerRoleClassification: row.buyerRoleClassification,
            sendableStatus: row.sendableStatus,
            materializationRunId: materialization.materializationRunId,
            sandboxProjectionOnly: true
          }
        });
      });
    }

    if (prepared.length === 0) {
      throw new BadRequestException("Sandbox session start requires at least one prepared lead");
    }

    const now = new Date();
    const clockEvidence = this.buildClockEvidence({
      mode: session.mode as CampaignSandboxModeValue,
      leadCount: prepared.length,
      capturedAt: now,
      sequenceStepCount: Number(session.campaign.sequencePreset?.stepCount ?? 0)
    });
    const liveEquivalentTimingEvidence = this.buildLiveEquivalentTimingEvidence(session.campaign.sequencePreset);
    const compositionEligibilityTraces = this.buildCompositionEligibilityTraces(prepared);
    const mockRenderedCopy = this.buildMockRenderedCopy({
      prepared,
      campaignName: String(session.campaign.campaignName ?? "Sandbox Campaign")
    });
    const warningReasonCodes = this.collectWarningReasonCodes(compositionEligibilityTraces);
    const leadMaterializationSummary = this.buildLeadMaterializationSummary({
      prepared,
      materialization,
      startedAt: now,
      leadSourceMode: String(session.leadSourceMode ?? "REAL_SAMPLE"),
      authorityContract
    });
    const leadMaterializationTrace = this.buildLeadMaterializationTrace({
      prepared,
      materialization,
      startedAt: now
    });
    const queueTransitionTimeline = {
      transitions: [
        {
          state: "QUEUED",
          at: now.toISOString(),
          queueKey: "sandbox.execution-clock"
        },
        {
          state: "RUNNING",
          at: now.toISOString(),
          queueKey: "sandbox.execution-clock"
        },
        {
          state: "COMPLETED_NO_DISPATCH",
          at: now.toISOString(),
          queueKey: "sandbox.execution-clock"
        }
      ]
    };

    await (prisma as any).$transaction([
      (prisma as any).campaignSandboxSession.update({
        where: { id: sessionId },
        data: {
          status: "COMPLETED",
          updatedAt: now
        }
      }),
      (prisma as any).campaignSandboxSessionLead.deleteMany({ where: { sessionId } }),
      (prisma as any).campaignSandboxSessionLead.createMany({
        data: prepared.map((lead) => ({
          sessionId,
          contactId: lead.contactId,
          accountId: lead.accountId,
          leadJson: lead.leadJson
        }))
      }),
      (prisma as any).campaignSandboxArtifact.create({
        data: {
          sessionId,
          artifactType: "sandbox.launch-checks",
          payload: launchChecks
        }
      }),
      (prisma as any).campaignSandboxArtifact.create({
        data: {
          sessionId,
          artifactType: "sandbox.runtime.dependency-snapshot-context",
          payload: dependencySnapshotContext
        }
      }),
      (prisma as any).campaignSandboxArtifact.create({
        data: {
          sessionId,
          artifactType: "sandbox.runtime.composition-eligibility-trace",
          payload: {
            leadCount: compositionEligibilityTraces.length,
            traces: compositionEligibilityTraces,
            warningReasonCodes
          }
        }
      }),
      (prisma as any).campaignSandboxArtifact.create({
        data: {
          sessionId,
          artifactType: "sandbox.runtime.mock-rendered-copy",
          payload: {
            leadCount: mockRenderedCopy.length,
            renders: mockRenderedCopy,
            warningReasonCodes
          }
        }
      }),
      (prisma as any).campaignSandboxArtifact.create({
        data: {
          sessionId,
          artifactType: "sandbox.runtime.queue-transition-timeline",
          payload: queueTransitionTimeline
        }
      }),
      (prisma as any).campaignSandboxArtifact.create({
        data: {
          sessionId,
          artifactType: "sandbox.runtime.lead-materialization-summary",
          payload: leadMaterializationSummary
        }
      }),
      (prisma as any).campaignSandboxArtifact.create({
        data: {
          sessionId,
          artifactType: "sandbox.runtime.lead-materialization-trace",
          payload: leadMaterializationTrace
        }
      }),
      (prisma as any).campaignSandboxArtifact.create({
        data: {
          sessionId,
          artifactType: "sandbox.runtime-input-preparation",
          payload: {
            preparedLeadCount: prepared.length,
            sourceBreakdown: this.computeSourceBreakdown(prepared),
            requestedBy: context.principalId ?? context.principalEmail ?? null,
            requestedAt: now.toISOString(),
            startReason: dto.startReason ?? null,
            materialization: materialization
              ? {
                  materializationRunId: materialization.materializationRunId,
                  materializationStatus: materialization.materializationStatus,
                  projectedLeadCount: materialization.projectedLeadCount,
                  canonicalContactCount: materialization.canonicalContactIds.length,
                  reasonCodes: materialization.reasonCodes,
                  policySnapshot: materialization.policySnapshot
                }
              : null,
            policy: {
              realSampleLimit: REAL_SAMPLE_LIMIT,
              manualSelectionLimit: MANUAL_SELECTION_LIMIT,
              syntheticLimit: SYNTHETIC_LIMIT,
              mixedTotalLimit: MIXED_TOTAL_LIMIT
            },
            dependencySnapshotContext
          }
        }
      }),
      (prisma as any).campaignSandboxArtifact.create({
        data: {
          sessionId,
          artifactType: "sandbox.clock.evidence",
          payload: clockEvidence
        }
      }),
      (prisma as any).campaignSandboxArtifact.create({
        data: {
          sessionId,
          artifactType: "sandbox.live-equivalent-timing.evidence",
          payload: liveEquivalentTimingEvidence
        }
      }),
      (prisma as any).campaignSandboxEvent.create({
        data: {
          sessionId,
          eventType: "campaign_sandbox_lead_materialization_evaluated",
          payload: {
            materializationStatus: materialization?.materializationStatus ?? "PREEXISTING_ONLY",
            materializationRunId: materialization?.materializationRunId ?? null,
            lineageCounts: leadMaterializationSummary.lineageCounts,
            sourcePathCounts: leadMaterializationSummary.sourcePathCounts,
            reasonCodes: leadMaterializationSummary.reasonCodes,
            dispatchMode: SANDBOX_DISPATCH_MODE_NO_DISPATCH
          }
        }
      }),
      (prisma as any).campaignSandboxEvent.create({
        data: {
          sessionId,
          eventType: "campaign_sandbox_session_started",
          payload: {
            mode: session.mode,
            leadSourceMode: session.leadSourceMode,
            preparedLeadCount: prepared.length,
            sourceBreakdown: this.computeSourceBreakdown(prepared),
            startReason: dto.startReason ?? null,
            authorityContract,
            materializationStatus: materialization?.materializationStatus ?? null,
            materializationRunId: materialization?.materializationRunId ?? null,
            warningReasonCodes
          }
        }
      }),
      (prisma as any).campaignSandboxQueueState.create({
        data: {
          sessionId,
          queueKey: "sandbox.execution-clock",
          stateJson: {
            status: "RUNNING",
            mode: session.mode,
            dispatchMode: SANDBOX_DISPATCH_MODE_NO_DISPATCH,
            preparedLeadCount: prepared.length,
            observedAt: now.toISOString()
          }
        }
      }),
      (prisma as any).campaignSandboxQueueState.create({
        data: {
          sessionId,
          queueKey: "sandbox.execution-clock",
          stateJson: {
            status: "COMPLETED_NO_DISPATCH",
            mode: session.mode,
            dispatchMode: SANDBOX_DISPATCH_MODE_NO_DISPATCH,
            preparedLeadCount: prepared.length,
            warningReasonCodes,
            observedAt: now.toISOString()
          }
        }
      })
    ]);

    return this.getSession(sessionId, context);
  }

  private buildCampaignSnapshot(campaign: Record<string, unknown>) {
    const resolvedDefaultsProvenance = this.buildResolvedDefaultsProvenance(campaign);
    return {
      capturedAt: new Date().toISOString(),
      campaign: {
        id: campaign.id,
        clientId: campaign.clientId,
        campaignName: campaign.campaignName,
        status: campaign.status,
        launchDate: campaign.launchDate,
        personalizationMode: campaign.personalizationMode,
        compositionPolicy: campaign.compositionPolicy,
        allowDeterministicFallback: campaign.allowDeterministicFallback,
        requireHumanReviewForPremium: campaign.requireHumanReviewForPremium,
        templateSet: campaign.templateSet,
        resolvedDefaultsProvenance,
        geographyScope: campaign.geographyScope,
        icpSummary: campaign.icpSummary
      },
      dependencies: {
        clientProfile: campaign.clientProfile,
        playbookVersion: campaign.playbookVersion,
        offerProfile: campaign.offerProfile,
        sequencePreset: campaign.sequencePreset,
        dependencyPath: {
          clientProfileId: campaign.clientProfileId,
          playbookVersionId: campaign.playbookVersionId,
          offerProfileId: campaign.offerProfileId,
          sequencePresetId: campaign.sequencePresetId,
          primaryTemplateIds: this.readPrimaryTemplateIds(campaign.templateSet)
        }
      },
      dataBoundary: {
        sandboxWritesOnly: true,
        excludesLiveRuntimeTables: [
          "Message",
          "Thread",
          "SuppressionRecord",
          "ReplySLARecord",
          "CampaignEconomicsSnapshot"
        ]
      }
    };
  }

  private computeSnapshotHash(snapshot: unknown): string {
    const stable = JSON.stringify(snapshot);
    return createHash("sha256").update(stable).digest("hex");
  }

  private async prepareRuntimeInputs(session: any, dto: StartCampaignSandboxSessionDto): Promise<PreparedSandboxLead[]> {
    const mode = String(session.leadSourceMode) as CampaignSandboxLeadSourceModeValue;
    const realSampleLimit = Math.max(1, Math.min(Number(dto.realSampleLimit ?? REAL_SAMPLE_LIMIT), REAL_SAMPLE_LIMIT));
    const requestedManualIds = Array.isArray(dto.manualContactIds)
      ? Array.from(new Set(dto.manualContactIds.map((id) => String(id).trim()).filter(Boolean)))
      : [];
    const requestedSynthetic = Array.isArray(dto.syntheticLeads)
      ? dto.syntheticLeads.filter((entry) => !!entry && typeof entry === "object")
      : [];

    if (requestedManualIds.length > MANUAL_SELECTION_LIMIT) {
      throw new BadRequestException(`manualContactIds exceeds limit ${MANUAL_SELECTION_LIMIT}`);
    }
    if (requestedSynthetic.length > SYNTHETIC_LIMIT) {
      throw new BadRequestException(`syntheticLeads exceeds limit ${SYNTHETIC_LIMIT}`);
    }

    if (mode === "REAL_SAMPLE" && (requestedManualIds.length > 0 || requestedSynthetic.length > 0)) {
      throw new BadRequestException("REAL_SAMPLE mode does not accept manualContactIds or syntheticLeads");
    }
    if (mode === "MANUAL_SELECTION" && requestedManualIds.length === 0) {
      throw new BadRequestException("MANUAL_SELECTION mode requires manualContactIds");
    }
    if (mode === "SYNTHETIC" && requestedSynthetic.length === 0) {
      throw new BadRequestException("SYNTHETIC mode requires syntheticLeads");
    }

    const prepared: PreparedSandboxLead[] = [];

    if (mode === "REAL_SAMPLE" || mode === "MIXED") {
      const sampled = await prisma.contact.findMany({
        where: {
          ...(session.campaign.clientId ? { clientId: session.campaign.clientId } : {})
        },
        select: {
          id: true,
          accountId: true,
          clientId: true,
          firstName: true,
          lastName: true,
          email: true,
          title: true,
          location: true,
          buyerRoleClassification: true,
          sendableStatus: true
        },
        orderBy: [{ createdAt: "desc" }],
        take: realSampleLimit
      });

      sampled.forEach((row) => {
        prepared.push({
          contactId: row.id,
          accountId: row.accountId,
          sourceType: "REAL_SAMPLE",
          lineage: "PREEXISTING_CANONICAL",
          sourcePath: "IMPORTED",
          leadJson: {
            sourceType: "REAL_SAMPLE",
            lineage: "PREEXISTING_CANONICAL",
            sourcePath: "IMPORTED",
            contactId: row.id,
            accountId: row.accountId,
            clientId: row.clientId,
            firstName: row.firstName,
            lastName: row.lastName,
            email: row.email,
            title: row.title,
            location: row.location,
            buyerRoleClassification: row.buyerRoleClassification,
            sendableStatus: row.sendableStatus,
            sandboxProjectionOnly: true
          }
        });
      });
    }

    if (mode === "MANUAL_SELECTION" || mode === "MIXED") {
      const rows = requestedManualIds.length
          ? await prisma.contact.findMany({
            where: {
              id: { in: requestedManualIds },
              ...(session.campaign.clientId ? { clientId: session.campaign.clientId } : {})
            },
            select: {
              id: true,
              accountId: true,
              clientId: true,
              firstName: true,
              lastName: true,
              email: true,
              title: true,
              location: true,
              buyerRoleClassification: true,
              sendableStatus: true
            },
            take: MANUAL_SELECTION_LIMIT
          })
        : [];

      rows.forEach((row) => {
        prepared.push({
          contactId: row.id,
          accountId: row.accountId,
          sourceType: "MANUAL_SELECTION",
          lineage: "PREEXISTING_CANONICAL",
          sourcePath: "IMPORTED",
          leadJson: {
            sourceType: "MANUAL_SELECTION",
            lineage: "PREEXISTING_CANONICAL",
            sourcePath: "IMPORTED",
            contactId: row.id,
            accountId: row.accountId,
            clientId: row.clientId,
            firstName: row.firstName,
            lastName: row.lastName,
            email: row.email,
            title: row.title,
            location: row.location,
            buyerRoleClassification: row.buyerRoleClassification,
            sendableStatus: row.sendableStatus,
            sandboxProjectionOnly: true
          }
        });
      });
    }

    if (mode === "SYNTHETIC" || mode === "MIXED") {
      const cappedSynthetic = requestedSynthetic.slice(0, SYNTHETIC_LIMIT);
      cappedSynthetic.forEach((record, index) => {
        prepared.push({
          contactId: null,
          accountId: null,
          sourceType: "SYNTHETIC",
          lineage: "MATERIALIZED_AT_START",
          sourcePath: "SYNTHETIC_INPUT",
          leadJson: {
            sourceType: "SYNTHETIC",
            lineage: "MATERIALIZED_AT_START",
            sourcePath: "SYNTHETIC_INPUT",
            syntheticLeadKey: `synthetic-${index + 1}`,
            payload: record,
            sandboxProjectionOnly: true
          }
        });
      });
    }

    if (mode === "MIXED" && prepared.length > MIXED_TOTAL_LIMIT) {
      throw new BadRequestException(`MIXED mode prepared lead total exceeds limit ${MIXED_TOTAL_LIMIT}`);
    }

    if (mode === "MANUAL_SELECTION" && prepared.length > MANUAL_SELECTION_LIMIT) {
      throw new BadRequestException(`MANUAL_SELECTION mode exceeds limit ${MANUAL_SELECTION_LIMIT}`);
    }

    if (mode === "SYNTHETIC" && prepared.length > SYNTHETIC_LIMIT) {
      throw new BadRequestException(`SYNTHETIC mode exceeds limit ${SYNTHETIC_LIMIT}`);
    }

    return prepared;
  }

  private computeSourceBreakdown(prepared: PreparedSandboxLead[]) {
    return prepared.reduce(
      (acc, row) => {
        if (row.sourceType === "REAL_SAMPLE") {
          acc.realSample += 1;
        } else if (row.sourceType === "MANUAL_SELECTION") {
          acc.manualSelection += 1;
        } else if (row.sourceType === "SYNTHETIC") {
          acc.synthetic += 1;
        } else if (row.sourceType === "PROJECTED_MATERIALIZED") {
          acc.projectedMaterialized += 1;
        }
        if (row.lineage === "PREEXISTING_CANONICAL") {
          acc.preexistingCanonical += 1;
        }
        if (row.lineage === "MATERIALIZED_AT_START") {
          acc.materializedAtStart += 1;
        }
        if (row.sourcePath === "IMPORTED") {
          acc.sourcePathImported += 1;
        }
        if (row.sourcePath === "DISCOVERY") {
          acc.sourcePathDiscovery += 1;
        }
        if (row.sourcePath === "RESEARCH_MATERIALIZED_AT_START") {
          acc.sourcePathResearchMaterializedAtStart += 1;
        }
        if (row.sourcePath === "SYNTHETIC_INPUT") {
          acc.sourcePathSyntheticInput += 1;
        }
        acc.total += 1;
        return acc;
      },
      {
        realSample: 0,
        manualSelection: 0,
        synthetic: 0,
        projectedMaterialized: 0,
        preexistingCanonical: 0,
        materializedAtStart: 0,
        sourcePathImported: 0,
        sourcePathDiscovery: 0,
        sourcePathResearchMaterializedAtStart: 0,
        sourcePathSyntheticInput: 0,
        total: 0
      }
    );
  }

  private buildLeadMaterializationSummary(input: {
    prepared: PreparedSandboxLead[];
    materialization: any;
    startedAt: Date;
    leadSourceMode: string;
    authorityContract: Record<string, unknown>;
  }) {
    const lineageCounts = {
      PREEXISTING_CANONICAL: input.prepared.filter((row) => row.lineage === "PREEXISTING_CANONICAL").length,
      MATERIALIZED_AT_START: input.prepared.filter((row) => row.lineage === "MATERIALIZED_AT_START").length
    };
    const sourcePathCounts = {
      IMPORTED: input.prepared.filter((row) => row.sourcePath === "IMPORTED").length,
      DISCOVERY: input.prepared.filter((row) => row.sourcePath === "DISCOVERY").length,
      RESEARCH_MATERIALIZED_AT_START: input.prepared.filter((row) => row.sourcePath === "RESEARCH_MATERIALIZED_AT_START").length,
      SYNTHETIC_INPUT: input.prepared.filter((row) => row.sourcePath === "SYNTHETIC_INPUT").length
    };

    return {
      dispatchMode: SANDBOX_DISPATCH_MODE_NO_DISPATCH,
      advisoryOnly: true,
      launchAuthority: "live_launch_checks_required",
      authorityContract: input.authorityContract,
      leadSourceMode: input.leadSourceMode,
      preparedLeadCount: input.prepared.length,
      materializationInvoked: Boolean(input.materialization),
      materializationStatus: input.materialization?.materializationStatus ?? "PREEXISTING_ONLY",
      materializationRunId: input.materialization?.materializationRunId ?? null,
      lineageCounts,
      sourcePathCounts,
      policyDecisionSummary: {
        policySnapshot: input.materialization?.policySnapshot ?? null,
        reasonCodes: input.materialization?.reasonCodes ?? []
      },
      provenanceSummary: input.materialization?.provenanceSummary ?? null,
      sendabilityQualitySummary: input.materialization?.qualityGateSummary ?? null,
      reasonCodes: input.materialization?.reasonCodes ?? [],
      reservedSourcePaths: ["DISCOVERY"],
      capturedAt: input.startedAt.toISOString()
    };
  }

  private buildLeadMaterializationTrace(input: { prepared: PreparedSandboxLead[]; materialization: any; startedAt: Date }) {
    return {
      dispatchMode: SANDBOX_DISPATCH_MODE_NO_DISPATCH,
      materializationRunId: input.materialization?.materializationRunId ?? null,
      materializationStatus: input.materialization?.materializationStatus ?? "PREEXISTING_ONLY",
      reasonCodes: input.materialization?.reasonCodes ?? [],
      entries: input.prepared.map((row, index) => ({
        leadKey: `lead-${index + 1}`,
        contactId: row.contactId,
        accountId: row.accountId,
        sourceType: row.sourceType,
        lineage: row.lineage,
        sourcePath: row.sourcePath,
        materializationRunId: row.leadJson.materializationRunId ?? null
      })),
      capturedAt: input.startedAt.toISOString()
    };
  }

  private buildClockEvidence(input: {
    mode: CampaignSandboxModeValue;
    leadCount: number;
    capturedAt: Date;
    sequenceStepCount: number;
  }) {
    const sequenceStepCount = Math.max(1, input.sequenceStepCount || 1);
    const defaultAcceleratedIntervalSeconds = 300;
    if (input.mode === "IMMEDIATE") {
      return {
        clockMode: "IMMEDIATE",
        description: "All eligible sandbox flow runs immediately and bypasses normal scheduler delay semantics.",
        runAt: input.capturedAt.toISOString(),
        leadCount: input.leadCount,
        sequenceStepCount
      };
    }

    if (input.mode === "ACCELERATED") {
      return {
        clockMode: "ACCELERATED",
        description: "Live delays are compressed into short intervals while preserving step order.",
        leadCount: input.leadCount,
        sequenceStepCount,
        acceleratedIntervalSeconds: defaultAcceleratedIntervalSeconds,
        estimatedWindowSeconds: sequenceStepCount * defaultAcceleratedIntervalSeconds
      };
    }

    return {
      clockMode: "STEP_THROUGH",
      description: "Manual operator advance required for each send/review stage in sandbox.",
      leadCount: input.leadCount,
      sequenceStepCount,
      manualAdvanceRequired: true
    };
  }

  private buildLiveEquivalentTimingEvidence(sequencePreset: any) {
    const rawStepDefinitions = Array.isArray(sequencePreset?.stepDefinitions) ? sequencePreset.stepDefinitions : [];
    const timingMap = rawStepDefinitions.map((step: Record<string, unknown>, index: number) => {
      const liveDelayDays =
        typeof step.delayDays === "number"
          ? step.delayDays
          : typeof step.waitDays === "number"
            ? step.waitDays
            : typeof step.delayHours === "number"
              ? Number((step.delayHours as number) / 24)
              : 0;
      return {
        stepNumber: index + 1,
        templateId: typeof step.templateId === "string" ? step.templateId : null,
        liveEquivalentDelayDays: liveDelayDays,
        sourceStep: step
      };
    });

    return {
      sequencePresetId: sequencePreset?.id ?? null,
      sequencePresetName: sequencePreset?.name ?? null,
      stepCount: timingMap.length,
      timingMap,
      derivedAt: new Date().toISOString(),
      note: "Evidence only. Sandbox execution does not mutate live scheduling state."
    };
  }

  private buildDependencySnapshotContext(session: any, authorityContract: Record<string, unknown>) {
    const resolvedDefaultsProvenance = this.buildResolvedDefaultsProvenance(session.campaign ?? {});
    return {
      campaignId: session.campaignId,
      clientId: session.campaign?.clientId ?? null,
      campaignName: session.campaign?.campaignName ?? null,
      campaignStatus: session.campaign?.status ?? null,
      dependencyPath: {
        clientProfileId: session.campaign?.clientProfileId ?? null,
        playbookVersionId: session.campaign?.playbookVersionId ?? null,
        offerProfileId: session.campaign?.offerProfileId ?? null,
        sequencePresetId: session.campaign?.sequencePresetId ?? null,
        primaryTemplateIds: this.readPrimaryTemplateIds(session.campaign?.templateSet)
      },
      resolvedDefaultsProvenance,
      sequencePreset: {
        id: session.campaign?.sequencePreset?.id ?? null,
        name: session.campaign?.sequencePreset?.name ?? null,
        stepCount: session.campaign?.sequencePreset?.stepCount ?? 0
      },
      authorityContract,
      dispatchMode: SANDBOX_DISPATCH_MODE_NO_DISPATCH,
      capturedAt: new Date().toISOString()
    };
  }

  private buildSandboxAuthorityContract(session: any) {
    const campaignType = String(session?.campaign?.campaignType ?? "");
    return {
      version: SANDBOX_POLICY_CONTRACT_VERSION,
      v15PolicyBoundary: "sandbox_rehearsal_not_launch_authority",
      supportedCampaignTypes: ["BUSINESS", "AGENCY"],
      campaignType,
      sandboxAuthority: {
        advisoryOnly: true,
        noDispatch: true,
        mayRunRehearsalChecks: true,
        mayGenerateArtifactsAndSignoffNotes: true,
        mayNotApproveOrActivateCampaign: true
      },
      launchAuthority: {
        source: "live_campaign_lifecycle_only",
        requiresRequiredAndPromotedRequiredChecks: true
      }
    };
  }

  private asRecord(value: unknown): Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  }

  private readPrimaryTemplateIds(templateSet: unknown): string[] {
    const payload = this.asRecord(templateSet);
    const list = payload.primaryTemplateIds;
    if (!Array.isArray(list)) {
      return [];
    }
    return list
      .filter((entry): entry is string => typeof entry === "string")
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);
  }

  private buildResolvedDefaultsProvenance(campaign: Record<string, unknown>) {
    const templateSet = this.asRecord(campaign.templateSet);
    const assemblyProvenance = this.asRecord(templateSet.assemblyProvenance);
    const components = this.asRecord(assemblyProvenance.components);
    const resolvedDefaultsSnapshot = this.asRecord(assemblyProvenance.resolvedDefaultsSnapshot);

    return {
      assemblySource: assemblyProvenance.assemblySource ?? null,
      resolvedByPolicyContract: assemblyProvenance.resolvedByPolicyContract ?? null,
      resolvedAt: assemblyProvenance.resolvedAt ?? null,
      defaultAnchorClientId: assemblyProvenance.defaultAnchorClientId ?? null,
      components: {
        clientProfileId: this.asRecord(components.clientProfileId),
        playbookVersionId: this.asRecord(components.playbookVersionId),
        offerProfileId: this.asRecord(components.offerProfileId),
        sequencePresetId: this.asRecord(components.sequencePresetId),
        primaryTemplateIds: this.asRecord(components.primaryTemplateIds)
      },
      resolvedDefaultsSnapshot: {
        clientProfileId: resolvedDefaultsSnapshot.clientProfileId ?? null,
        playbookVersionId: resolvedDefaultsSnapshot.playbookVersionId ?? null,
        offerProfileId: resolvedDefaultsSnapshot.offerProfileId ?? null,
        sequencePresetId: resolvedDefaultsSnapshot.sequencePresetId ?? null,
        primaryTemplateIds: Array.isArray(resolvedDefaultsSnapshot.primaryTemplateIds)
          ? resolvedDefaultsSnapshot.primaryTemplateIds
          : []
      }
    };
  }

  private buildCompositionEligibilityTraces(prepared: PreparedSandboxLead[]) {
    return prepared.map((lead, index) => {
      const email = typeof lead.leadJson.email === "string" ? lead.leadJson.email.trim() : "";
      const warningReasonCodes: string[] = [];
      const blockedReasonCodes: string[] = [];

      if (lead.sourceType !== "SYNTHETIC" && !email) {
        blockedReasonCodes.push("missing_email_for_mock_render");
      }
      if (lead.sourceType === "SYNTHETIC") {
        warningReasonCodes.push("synthetic_input_used");
      }

      return {
        leadKey: `lead-${index + 1}`,
        sourceType: lead.sourceType,
        contactId: lead.contactId,
        accountId: lead.accountId,
        eligible: blockedReasonCodes.length === 0,
        blockedReasonCodes,
        warningReasonCodes
      };
    });
  }

  private buildMockRenderedCopy(input: { prepared: PreparedSandboxLead[]; campaignName: string }) {
    return input.prepared.map((lead, index) => {
      const firstName = typeof lead.leadJson.firstName === "string" ? lead.leadJson.firstName : "there";
      const email = typeof lead.leadJson.email === "string" ? lead.leadJson.email.trim() : "";
      const blocked = lead.sourceType !== "SYNTHETIC" && !email;
      return {
        leadKey: `lead-${index + 1}`,
        sourceType: lead.sourceType,
        eligible: !blocked,
        reasonCodes: blocked ? ["missing_email_for_mock_render"] : [],
        rendered: blocked
          ? null
          : {
              subject: `[SANDBOX][NO_DISPATCH] ${input.campaignName} quick intro`,
              body: `Hi ${firstName}, this is a sandbox-rendered no-dispatch copy preview for ${input.campaignName}.`,
              dispatchMode: SANDBOX_DISPATCH_MODE_NO_DISPATCH,
              renderedAt: new Date().toISOString()
            }
      };
    });
  }

  private collectWarningReasonCodes(traces: Array<{ blockedReasonCodes: string[]; warningReasonCodes: string[] }>): string[] {
    return Array.from(
      new Set(traces.flatMap((trace) => [...(trace.blockedReasonCodes ?? []), ...(trace.warningReasonCodes ?? [])]))
    );
  }

  private buildFailedLaunchChecksSummary(launchChecks: any) {
    const failedChecks = Array.isArray(launchChecks?.checks)
      ? launchChecks.checks.filter((check: Record<string, unknown>) => !Boolean(check.passed))
      : [];
    return {
      passed: false,
      failedCheckCount: failedChecks.length,
      failedCheckKeys: failedChecks.map((check: Record<string, unknown>) => String(check.key ?? "unknown_check")),
      failedChecks,
      capturedAt: new Date().toISOString()
    };
  }

  private assertClientReadable(clientId: string | null, context: TenantRequestContext) {
    if (context.principalType === "client") {
      const effectiveClientId = context.scopedClientId ?? context.clientId ?? context.tenantId;
      if (!effectiveClientId) {
        throw new ForbiddenException("Cross-tenant access is forbidden");
      }
      if (clientId && effectiveClientId !== clientId) {
        throw new ForbiddenException("Cross-tenant access is forbidden");
      }
    }
  }

  private toView(value: unknown): SandboxSessionView {
    return JSON.parse(JSON.stringify(value)) as SandboxSessionView;
  }
}
