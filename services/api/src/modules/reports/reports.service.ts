import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import {
  EventSource,
  Prisma,
  ReplyClassification,
  WeeklyReportGenerationLock,
  WeeklyReportDeliveryStatus,
  WeeklyReportGenerationSource,
  WeeklyReportScope,
  prisma
} from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CampaignEconomicsService } from "../campaign-economics/campaign-economics.service";
import { NotificationsService } from "../notifications/notifications.service";
import { assertAgencyOnlyClientLayerAccess } from "../campaigns/campaign-tenancy-policy";

interface GenerateWeeklyReportInput {
  clientId: string;
  scope?: WeeklyReportScope;
  anchorDate?: string;
  timezone?: string;
  generationSource?: "scheduler" | "manual" | "replay";
  correlationId?: string;
  retryAttempt?: number;
}

interface ProcessWeeklyReportGenerationJobData {
  clientId: string;
  scope: "CLIENT" | "INTERNAL";
  anchorDate: string;
  timezone?: string;
  generationSource: "scheduler" | "manual" | "replay";
  correlationId: string;
  retryAttempt: number;
  enqueuedAt: string;
}

interface WeeklyRange {
  start: Date;
  end: Date;
  timezone: string;
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly campaignEconomicsService: CampaignEconomicsService,
    private readonly notificationsService: NotificationsService
  ) {}

  async listReports(input: { clientId?: string; limit?: number }, context: TenantRequestContext) {
    const requestedClientId = this.resolveTenantClientId(input.clientId, context);
    this.assertClientLayerReportsAccess({ context, clientId: requestedClientId });
    const take = Math.max(1, Math.min(input.limit ?? 25, 100));

    return prisma.weeklyReport.findMany({
      where: {
        clientId: requestedClientId
      },
      orderBy: [{ reportingPeriodStart: "desc" }, { createdAt: "desc" }],
      take
    });
  }

  async getReport(reportId: string, context: TenantRequestContext) {
    const report = await prisma.weeklyReport.findUnique({ where: { id: reportId } });
    if (!report) {
      throw new NotFoundException("Weekly report not found");
    }

    this.assertClientLayerReportsAccess({ context, clientId: report.clientId });
    this.assertClientReadable(report.clientId, context);

    return report;
  }

  async exportCsv(reportId: string, context: TenantRequestContext) {
    const report = await this.getReport(reportId, context);
    const summary = this.readSummarySnapshot(report.summarySnapshot);
    const campaigns = Array.isArray(summary.campaigns) ? summary.campaigns : [];

    const header = [
      "reportId",
      "clientId",
      "periodStart",
      "periodEnd",
      "timezone",
      "campaignId",
      "campaignName",
      "emailsSent",
      "replies",
      "qualifiedReplies",
      "handoffsProposed",
      "handoffsScheduled",
      "handoffsHeld",
      "suppressionBlocks",
      "benchmarkReplyRateLow",
      "benchmarkReplyRateHigh",
      "benchmarkHandoffRateLow",
      "benchmarkHandoffRateHigh",
      "replySlaBreaches",
      "leadPoolWarningStatus",
      "evaluationWindowOverridden"
    ];

    const rows = campaigns.map((campaign: Record<string, unknown>) => [
      report.id,
      report.clientId,
      report.reportingPeriodStart.toISOString(),
      report.reportingPeriodEnd.toISOString(),
      String(summary.timezone ?? "UTC"),
      String(campaign.campaignId ?? ""),
      String(campaign.campaignName ?? ""),
      Number(campaign.emailsSent ?? 0),
      Number(campaign.replies ?? 0),
      Number(campaign.qualifiedReplies ?? 0),
      Number(campaign.handoffsProposed ?? 0),
      Number(campaign.handoffsScheduled ?? 0),
      Number(campaign.handoffsHeld ?? 0),
      Number(campaign.suppressionBlocks ?? 0),
      campaign.benchmark && typeof campaign.benchmark === "object"
        ? Number((campaign.benchmark as Record<string, unknown>).replyRateLow ?? 0)
        : 0,
      campaign.benchmark && typeof campaign.benchmark === "object"
        ? Number((campaign.benchmark as Record<string, unknown>).replyRateHigh ?? 0)
        : 0,
      campaign.benchmark && typeof campaign.benchmark === "object"
        ? Number((campaign.benchmark as Record<string, unknown>).handoffRateLow ?? 0)
        : 0,
      campaign.benchmark && typeof campaign.benchmark === "object"
        ? Number((campaign.benchmark as Record<string, unknown>).handoffRateHigh ?? 0)
        : 0,
      Number(campaign.replySlaBreaches ?? 0),
      String(campaign.leadPoolWarningStatus ?? ""),
      Boolean(campaign.evaluationWindowOverridden)
    ]);

    const csv = [header, ...rows].map((row) => row.map((value) => this.csvCell(value)).join(",")).join("\n");

    return {
      filename: `weekly-report-${report.id}.csv`,
      contentType: "text/csv",
      content: csv
    };
  }

  async generateWeeklyReport(input: GenerateWeeklyReportInput, context: TenantRequestContext) {
    let resolvedClientId: string | null = null;
    try {
      const clientId = this.resolveTenantClientId(input.clientId, context);
      this.assertClientLayerReportsAccess({ context, clientId });
      resolvedClientId = clientId;
      const timezone = input.timezone?.trim() || (await this.resolveClientTimezone(clientId));
      const range = this.computeMondaySundayRange(input.anchorDate, timezone);
      const generationSource = this.toDbGenerationSource(input.generationSource);
      const correlationId = input.correlationId?.trim() || null;
      const retryAttempt = Math.max(0, input.retryAttempt ?? 0);

      const existing = await this.findExistingReport(clientId, range.start, range.end, generationSource);

      if (existing) {
        if (correlationId) {
          await this.eventLedgerService.writeNormalizedEvent({
            entityType: "weekly_report_runtime",
            entityId: correlationId,
            eventType: "reports.weekly_report.duplicate_skipped",
            eventSource: EventSource.SCHEDULED_JOB,
            normalizedPayload: {
              reportId: existing.id,
              clientId,
              reportingPeriodStart: range.start.toISOString(),
              reportingPeriodEnd: range.end.toISOString(),
              generationSource: input.generationSource ?? "manual"
            }
          });
        }
        return existing;
      }

      const lock = await this.acquireGenerationLock({
        clientId,
        reportingPeriodStart: range.start,
        reportingPeriodEnd: range.end,
        generationSource,
        correlationId
      });

      if (!lock.acquired) {
        const locked = await this.findExistingReport(clientId, range.start, range.end, generationSource);
        if (locked) {
          if (correlationId) {
            await this.eventLedgerService.writeNormalizedEvent({
              entityType: "weekly_report_runtime",
              entityId: correlationId,
              eventType: "reports.weekly_report.duplicate_skipped",
              eventSource: EventSource.SCHEDULED_JOB,
              normalizedPayload: {
                reportId: locked.id,
                clientId,
                reportingPeriodStart: range.start.toISOString(),
                reportingPeriodEnd: range.end.toISOString(),
                generationSource: input.generationSource ?? "manual"
              }
            });
          }
          return locked;
        }
      }

      const client = await prisma.client.findUnique({
        where: { id: clientId },
        include: {
          campaigns: {
            include: {
              playbook: {
                include: {
                  benchmarkProfiles: true
                }
              },
              evaluationWindow: true
            }
          }
        }
      });

      if (!client) {
        throw new NotFoundException("Client not found");
      }

      const campaignIds = client.campaigns.map((campaign) => campaign.id);
      const aggregate = await this.aggregateCampaignMetrics(campaignIds, range);
      const economicsByCampaign = await this.collectEconomicsSnapshots(campaignIds, range, context);

      const campaigns = client.campaigns.map((campaign) => {
        const metrics = aggregate.get(campaign.id) ?? this.emptyCampaignMetrics();
        const benchmark = campaign.playbook?.benchmarkProfiles?.[0] ?? null;
        const replyRate = metrics.emailsSent > 0 ? metrics.replies / metrics.emailsSent : 0;
        const qualifiedReplyRate = metrics.emailsSent > 0 ? metrics.qualifiedReplies / metrics.emailsSent : 0;
        const handoffRate = metrics.emailsSent > 0 ? metrics.handoffsHeld / metrics.emailsSent : 0;

        return {
          campaignId: campaign.id,
          campaignName: campaign.campaignName,
          status: campaign.status,
          offerSummary: campaign.offerDefinitionSnapshot,
          icpSummary: campaign.icpSummary,
          emailsSent: metrics.emailsSent,
          replies: metrics.replies,
          qualifiedReplies: metrics.qualifiedReplies,
          handoffsProposed: metrics.handoffsProposed,
          handoffsScheduled: metrics.handoffsScheduled,
          handoffsHeld: metrics.handoffsHeld,
          suppressionBlocks: metrics.suppressionBlocks,
          replySlaBreaches: metrics.replySlaBreaches,
          replyRate,
          qualifiedReplyRate,
          handoffRate,
          benchmarkComparison: {
            replyRate,
            replyRateLow: benchmark?.replyRateLow ?? null,
            replyRateHigh: benchmark?.replyRateHigh ?? null,
            qualifiedReplyRate,
            qualifiedReplyRateLow: benchmark?.qualifiedReplyRateLow ?? null,
            qualifiedReplyRateHigh: benchmark?.qualifiedReplyRateHigh ?? null,
            handoffRate,
            handoffRateLow: benchmark?.expectedHandoffRateLow ?? null,
            handoffRateHigh: benchmark?.expectedHandoffRateHigh ?? null
          },
          economicsSnapshot: economicsByCampaign.get(campaign.id) ?? null,
          leadPoolWarningStatus: metrics.leadPoolWarningStatus,
          evaluationWindowOverridden:
            campaign.evaluationWindow?.status === "OVERRIDDEN" || Boolean(campaign.evaluationWindow?.overrideReason)
        };
      });

      const summarySnapshot = {
        timezone: range.timezone,
        generatedAt: new Date().toISOString(),
        generationSource: input.generationSource ?? "manual",
        correlationId,
        campaigns,
        totals: this.sumTotals(campaigns)
      } satisfies Record<string, unknown>;

      const report = await prisma.weeklyReport.create({
        data: {
          clientId,
          reportingPeriodStart: range.start,
          reportingPeriodEnd: range.end,
          generationSource,
          correlationId,
          scheduledWindowStart: range.start,
          scheduledWindowEnd: range.end,
          retryAttempt,
          generationMetadata: this.toInputJson({
            generationSource: input.generationSource ?? "manual",
            correlationId,
            retryAttempt,
            enqueuedAt: new Date().toISOString()
          }),
          deliveryStatus: WeeklyReportDeliveryStatus.PENDING,
          scope: input.scope ?? WeeklyReportScope.CLIENT,
          artifactUrl: null,
          summarySnapshot: this.toInputJson(summarySnapshot)
        }
      });

      if (lock.lockRecord) {
        await prisma.weeklyReportGenerationLock.update({
          where: { id: lock.lockRecord.id },
          data: {
            reportId: report.id,
            correlationId: correlationId ?? lock.lockRecord.correlationId
          }
        });
      }

      await this.eventLedgerService.writeNormalizedEvent({
        entityType: "weekly_report",
        entityId: report.id,
        eventType: "reports.weekly_report_generated",
        eventSource: generationSource === WeeklyReportGenerationSource.MANUAL ? EventSource.OPERATOR_ACTION : EventSource.SCHEDULED_JOB,
        normalizedPayload: {
          clientId,
          reportingPeriodStart: range.start.toISOString(),
          reportingPeriodEnd: range.end.toISOString(),
          scope: report.scope,
          timezone: range.timezone,
          generationSource: input.generationSource ?? "manual",
          correlationId,
          retryAttempt
        }
      });

      if (correlationId) {
        await this.eventLedgerService.writeNormalizedEvent({
          entityType: "weekly_report_runtime",
          entityId: correlationId,
          eventType: "reports.weekly_report.completed",
          eventSource: EventSource.SCHEDULED_JOB,
          normalizedPayload: {
            reportId: report.id,
            clientId,
            generationSource: input.generationSource ?? "manual",
            retryAttempt
          }
        });
      }

      return report;
    } catch (error) {
      if (input.correlationId) {
        await this.eventLedgerService.writeNormalizedEvent({
          entityType: "weekly_report_runtime",
          entityId: input.correlationId,
          eventType: "reports.weekly_report.failed",
          eventSource: EventSource.SCHEDULED_JOB,
          normalizedPayload: {
            clientId: resolvedClientId ?? input.clientId,
            generationSource: input.generationSource ?? "manual",
            retryAttempt: Math.max(0, input.retryAttempt ?? 0),
            error: error instanceof Error ? error.message : String(error)
          }
        });
      }
      await this.notificationsService.notifyWeeklyReportFailure({
        clientId: resolvedClientId ?? input.clientId,
        scope: input.scope ?? WeeklyReportScope.CLIENT,
        anchorDate: input.anchorDate ?? null,
        timezone: input.timezone ?? null,
        generationSource: input.generationSource ?? "manual",
        correlationId: input.correlationId ?? null,
        retryAttempt: Math.max(0, input.retryAttempt ?? 0),
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async processQueuedWeeklyReport(data: ProcessWeeklyReportGenerationJobData) {
    const clientId = data.clientId?.trim();
    if (!clientId) {
      throw new BadRequestException("clientId is required for queued weekly report processing");
    }

    const context: TenantRequestContext = {
      principalId: "system:weekly-report-worker",
      principalType: "operator",
      role: "ADMIN",
      requestId: data.correlationId
    };

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "weekly_report_runtime",
      entityId: data.correlationId,
      eventType: "reports.weekly_report.started",
      eventSource: EventSource.SCHEDULED_JOB,
      normalizedPayload: {
        clientId,
        generationSource: data.generationSource,
        retryAttempt: data.retryAttempt,
        enqueuedAt: data.enqueuedAt
      }
    });

    return this.generateWeeklyReport(
      {
        clientId,
        scope: data.scope as WeeklyReportScope,
        anchorDate: data.anchorDate,
        timezone: data.timezone,
        generationSource: data.generationSource,
        correlationId: data.correlationId,
        retryAttempt: data.retryAttempt
      },
      context
    );
  }

  async getClientOverview(clientId: string, context: TenantRequestContext) {
    this.assertClientLayerReportsAccess({ context, clientId });
    const scopedClientId = this.resolveTenantClientId(clientId, context);
    const latestReport = await prisma.weeklyReport.findFirst({
      where: { clientId: scopedClientId },
      orderBy: [{ reportingPeriodStart: "desc" }, { createdAt: "desc" }]
    });

    const activeCampaigns = await prisma.campaign.findMany({
      where: {
        clientId: scopedClientId,
        status: {
          in: ["ACTIVE", "APPROVED", "PAUSED"]
        }
      },
      orderBy: [{ updatedAt: "desc" }],
      take: 25,
      include: {
        leadPoolSnapshots: {
          orderBy: [{ capturedAt: "desc" }],
          take: 1
        }
      }
    });

    return {
      clientId: scopedClientId,
      latestReport,
      activeCampaigns: activeCampaigns.map((campaign) => ({
        id: campaign.id,
        campaignName: campaign.campaignName,
        status: campaign.status,
        leadPoolWarningStatus: campaign.leadPoolSnapshots[0]?.warningStatus ?? null,
        updatedAt: campaign.updatedAt
      }))
    };
  }

  async getCampaignHandoffLog(campaignId: string, context: TenantRequestContext, limit = 100) {
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      select: {
        id: true,
        campaignType: true,
        clientId: true
      }
    });
    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    this.assertClientLayerReportsAccess({ context, clientId: campaign.clientId, campaignType: campaign.campaignType ?? undefined });
    this.assertClientReadable(campaign.clientId, context);

    return prisma.handoff.findMany({
      where: { campaignId },
      orderBy: [{ updatedAt: "desc" }],
      take: Math.max(1, Math.min(limit, 200))
    });
  }

  private async collectEconomicsSnapshots(campaignIds: string[], range: WeeklyRange, context: TenantRequestContext) {
    const map = new Map<string, Record<string, unknown>>();

    for (const campaignId of campaignIds) {
      try {
        const snapshot = await this.campaignEconomicsService.generateSnapshot(
          {
            campaignId,
            periodStart: range.start.toISOString(),
            periodEnd: range.end.toISOString(),
            dryRun: true
          },
          context
        );

        map.set(campaignId, snapshot as unknown as Record<string, unknown>);
      } catch (error) {
        map.set(campaignId, {
          status: "snapshot_unavailable",
          error: error instanceof Error ? error.message : String(error)
        });
      }
    }

    return map;
  }

  private async aggregateCampaignMetrics(campaignIds: string[], range: WeeklyRange) {
    const metrics = new Map<string, ReturnType<typeof this.emptyCampaignMetrics>>();
    for (const campaignId of campaignIds) {
      metrics.set(campaignId, this.emptyCampaignMetrics());
    }

    if (campaignIds.length === 0) {
      return metrics;
    }

    const sentEvents = await prisma.eventLedgerEntry.findMany({
      where: {
        eventType: "messages.email_sent",
        timestamp: {
          gte: range.start,
          lte: range.end
        }
      },
      select: {
        entityId: true
      }
    });

    if (sentEvents.length > 0) {
      const messages = await prisma.message.findMany({
        where: { id: { in: sentEvents.map((event) => event.entityId) } },
        include: {
          thread: {
            select: {
              campaignId: true
            }
          }
        }
      });

      for (const message of messages) {
        const row = metrics.get(message.thread.campaignId);
        if (row) {
          row.emailsSent += 1;
        }
      }
    }

    const inboundReplyEvents = await prisma.eventLedgerEntry.findMany({
      where: {
        eventType: "replies.inbound_reply_received",
        timestamp: {
          gte: range.start,
          lte: range.end
        }
      },
      select: {
        entityId: true
      }
    });

    if (inboundReplyEvents.length > 0) {
      const replies = await prisma.reply.findMany({
        where: {
          id: {
            in: inboundReplyEvents.map((event) => event.entityId)
          }
        },
        include: {
          thread: {
            select: {
              campaignId: true
            }
          }
        }
      });

      for (const reply of replies) {
        const row = metrics.get(reply.thread.campaignId);
        if (!row) continue;
        row.replies += 1;
        if (reply.replyClassification === ReplyClassification.POSITIVE || reply.replyClassification === ReplyClassification.REFERRAL) {
          row.qualifiedReplies += 1;
        }
      }
    }

    const handoffEvents = await prisma.eventLedgerEntry.findMany({
      where: {
        eventType: {
          in: ["handoffs.handoff_created", "handoffs.handoff_scheduled", "handoffs.handoff_held"]
        },
        timestamp: {
          gte: range.start,
          lte: range.end
        }
      },
      select: {
        eventType: true,
        entityId: true
      }
    });

    if (handoffEvents.length > 0) {
      const handoffs = await prisma.handoff.findMany({
        where: {
          id: {
            in: handoffEvents.map((event) => event.entityId)
          }
        },
        select: {
          id: true,
          campaignId: true
        }
      });

      const byId = new Map(handoffs.map((handoff) => [handoff.id, handoff]));
      for (const event of handoffEvents) {
        const handoff = byId.get(event.entityId);
        if (!handoff) continue;
        const row = metrics.get(handoff.campaignId);
        if (!row) continue;

        if (event.eventType === "handoffs.handoff_created") row.handoffsProposed += 1;
        if (event.eventType === "handoffs.handoff_scheduled") row.handoffsScheduled += 1;
        if (event.eventType === "handoffs.handoff_held") row.handoffsHeld += 1;
      }
    }

    const suppressionEvents = await prisma.eventLedgerEntry.findMany({
      where: {
        eventType: "suppressions.contact_blocked",
        timestamp: {
          gte: range.start,
          lte: range.end
        }
      },
      select: {
        normalizedPayload: true
      }
    });

    for (const event of suppressionEvents) {
      const payload = this.payloadObject(event.normalizedPayload);
      const nestedPayload = this.payloadObject(payload.payload);
      const campaignId = typeof nestedPayload.campaignId === "string" ? nestedPayload.campaignId : null;
      if (!campaignId) continue;
      const row = metrics.get(campaignId);
      if (row) {
        row.suppressionBlocks += 1;
      }
    }

    const slaBreachEvents = await prisma.eventLedgerEntry.findMany({
      where: {
        eventType: "reply-sla.reply_sla_breached",
        timestamp: {
          gte: range.start,
          lte: range.end
        }
      },
      select: {
        entityId: true
      }
    });

    if (slaBreachEvents.length > 0) {
      const slaRows = await prisma.replySLARecord.findMany({
        where: {
          id: {
            in: slaBreachEvents.map((event) => event.entityId)
          }
        },
        select: {
          campaignId: true
        }
      });

      for (const slaRow of slaRows) {
        const row = metrics.get(slaRow.campaignId);
        if (row) {
          row.replySlaBreaches += 1;
        }
      }
    }

    const latestLeadPoolSnapshots = await prisma.leadPoolSnapshot.findMany({
      where: { campaignId: { in: campaignIds } },
      orderBy: [{ capturedAt: "desc" }]
    });
    for (const snapshot of latestLeadPoolSnapshots) {
      const row = metrics.get(snapshot.campaignId);
      if (row && row.leadPoolWarningStatus === null) {
        row.leadPoolWarningStatus = snapshot.warningStatus;
      }
    }

    return metrics;
  }

  private emptyCampaignMetrics() {
    return {
      emailsSent: 0,
      replies: 0,
      qualifiedReplies: 0,
      handoffsProposed: 0,
      handoffsScheduled: 0,
      handoffsHeld: 0,
      suppressionBlocks: 0,
      replySlaBreaches: 0,
      leadPoolWarningStatus: null as string | null
    };
  }

  private sumTotals(campaigns: Array<Record<string, unknown>>) {
    type Totals = {
      emailsSent: number;
      replies: number;
      qualifiedReplies: number;
      handoffsProposed: number;
      handoffsScheduled: number;
      handoffsHeld: number;
      suppressionBlocks: number;
      replySlaBreaches: number;
    };

    return campaigns.reduce(
      (acc: Totals, campaign) => {
        acc.emailsSent += Number(campaign.emailsSent ?? 0);
        acc.replies += Number(campaign.replies ?? 0);
        acc.qualifiedReplies += Number(campaign.qualifiedReplies ?? 0);
        acc.handoffsProposed += Number(campaign.handoffsProposed ?? 0);
        acc.handoffsScheduled += Number(campaign.handoffsScheduled ?? 0);
        acc.handoffsHeld += Number(campaign.handoffsHeld ?? 0);
        acc.suppressionBlocks += Number(campaign.suppressionBlocks ?? 0);
        acc.replySlaBreaches += Number(campaign.replySlaBreaches ?? 0);
        return acc;
      },
      {
        emailsSent: 0,
        replies: 0,
        qualifiedReplies: 0,
        handoffsProposed: 0,
        handoffsScheduled: 0,
        handoffsHeld: 0,
        suppressionBlocks: 0,
        replySlaBreaches: 0
      }
    );
  }

  private readSummarySnapshot(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return {};
    }
    return value as Record<string, unknown>;
  }

  private payloadObject(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return {};
    }
    return value as Record<string, unknown>;
  }

  private toInputJson(value: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
  }

  private csvCell(value: unknown) {
    const text = String(value ?? "");
    if (text.includes(",") || text.includes("\"") || text.includes("\n")) {
      return `"${text.replace(/\"/g, '""')}"`;
    }
    return text;
  }

  private assertClientReadable(clientId: string | null, context: TenantRequestContext) {
    const effectiveClientId = context.scopedClientId ?? context.clientId ?? context.tenantId;
    if (context.principalType === "client" && effectiveClientId && clientId && effectiveClientId !== clientId) {
      throw new ForbiddenException("Cross-tenant access is forbidden");
    }
  }

  private assertClientLayerReportsAccess(input: {
    context: TenantRequestContext;
    clientId?: string | null;
    campaignType?: "BUSINESS" | "AGENCY";
  }) {
    assertAgencyOnlyClientLayerAccess({
      ownerAccountType: input.context.ownershipAccountType,
      principalType: input.context.principalType,
      clientId: input.clientId,
      campaignType: input.campaignType
    });
  }

  private resolveTenantClientId(clientId: string | undefined, context: TenantRequestContext) {
    if (context.principalType === "client") {
      const effectiveClientId = context.clientId ?? context.tenantId;
      if (!effectiveClientId) {
        throw new ForbiddenException("Missing tenant context for client principal");
      }

      if (clientId && clientId !== effectiveClientId) {
        throw new ForbiddenException("Cross-tenant access is forbidden");
      }

      return effectiveClientId;
    }

    if (!clientId) {
      throw new BadRequestException("clientId is required");
    }
    return clientId;
  }

  private async resolveClientTimezone(clientId: string): Promise<string> {
    const contactWithTimezone = await prisma.contact.findFirst({
      where: {
        clientId,
        timezone: {
          not: null
        }
      },
      select: {
        timezone: true
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    return contactWithTimezone?.timezone?.trim() || "UTC";
  }

  private computeMondaySundayRange(anchorDate: string | undefined, timezone: string): WeeklyRange {
    const referenceDate = anchorDate ? new Date(anchorDate) : new Date();
    if (Number.isNaN(referenceDate.getTime())) {
      throw new BadRequestException("Invalid anchorDate");
    }

    const referenceParts = this.zonedParts(referenceDate, timezone);
    const mondayDelta = (referenceParts.weekday + 6) % 7;

    const mondayDate = new Date(
      Date.UTC(referenceParts.year, referenceParts.month - 1, referenceParts.day, 12, 0, 0, 0)
    );
    mondayDate.setUTCDate(mondayDate.getUTCDate() - mondayDelta - 7);

    const sundayDate = new Date(mondayDate);
    sundayDate.setUTCDate(sundayDate.getUTCDate() + 6);

    const start = this.toUtcInTimezone(
      {
        year: mondayDate.getUTCFullYear(),
        month: mondayDate.getUTCMonth() + 1,
        day: mondayDate.getUTCDate(),
        hour: 0,
        minute: 0,
        second: 0
      },
      timezone
    );

    const end = this.toUtcInTimezone(
      {
        year: sundayDate.getUTCFullYear(),
        month: sundayDate.getUTCMonth() + 1,
        day: sundayDate.getUTCDate(),
        hour: 23,
        minute: 59,
        second: 59
      },
      timezone
    );

    return { start, end, timezone };
  }

  private zonedParts(date: Date, timezone: string) {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short"
    });

    const parts = formatter.formatToParts(date);
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";

    const weekdayToken = get("weekday").toLowerCase();
    const weekdayMap: Record<string, number> = {
      sun: 0,
      mon: 1,
      tue: 2,
      wed: 3,
      thu: 4,
      fri: 5,
      sat: 6
    };

    return {
      year: Number(get("year")),
      month: Number(get("month")),
      day: Number(get("day")),
      weekday: weekdayMap[weekdayToken.slice(0, 3)] ?? 0
    };
  }

  private toUtcInTimezone(
    local: { year: number; month: number; day: number; hour: number; minute: number; second: number },
    timezone: string
  ) {
    const utcGuess = new Date(
      Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second)
    );

    const asLocal = new Date(utcGuess.toLocaleString("en-US", { timeZone: timezone }));
    const diffMs = utcGuess.getTime() - asLocal.getTime();
    return new Date(utcGuess.getTime() + diffMs);
  }

  private toDbGenerationSource(
    source: GenerateWeeklyReportInput["generationSource"]
  ): WeeklyReportGenerationSource {
    if (source === "scheduler") {
      return WeeklyReportGenerationSource.SCHEDULER;
    }
    if (source === "replay") {
      return WeeklyReportGenerationSource.REPLAY;
    }
    return WeeklyReportGenerationSource.MANUAL;
  }

  private async findExistingReport(
    clientId: string,
    start: Date,
    end: Date,
    source: WeeklyReportGenerationSource
  ) {
    return prisma.weeklyReport.findFirst({
      where: {
        clientId,
        reportingPeriodStart: start,
        reportingPeriodEnd: end,
        generationSource: source
      },
      orderBy: [{ createdAt: "desc" }]
    });
  }

  private async acquireGenerationLock(input: {
    clientId: string;
    reportingPeriodStart: Date;
    reportingPeriodEnd: Date;
    generationSource: WeeklyReportGenerationSource;
    correlationId: string | null;
  }): Promise<{ acquired: boolean; lockRecord: WeeklyReportGenerationLock | null }> {
    try {
      const lockRecord = await prisma.weeklyReportGenerationLock.create({
        data: {
          clientId: input.clientId,
          reportingPeriodStart: input.reportingPeriodStart,
          reportingPeriodEnd: input.reportingPeriodEnd,
          generationSource: input.generationSource,
          correlationId: input.correlationId
        }
      });
      return { acquired: true, lockRecord };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const lockRecord = await prisma.weeklyReportGenerationLock.findFirst({
          where: {
            clientId: input.clientId,
            reportingPeriodStart: input.reportingPeriodStart,
            reportingPeriodEnd: input.reportingPeriodEnd,
            generationSource: input.generationSource
          },
          orderBy: [{ createdAt: "desc" }]
        });
        return { acquired: false, lockRecord };
      }
      throw error;
    }
  }
}
