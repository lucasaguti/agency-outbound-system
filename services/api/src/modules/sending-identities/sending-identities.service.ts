import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import {
  Prisma,
  ReputationStatus,
  SendingIdentityDnsCheckRunStatus,
  SendingIdentityDnsRecordPurpose,
  SendingIdentityDnsRecordStatus,
  SendingIdentityStatus,
  WarmupState,
  prisma
} from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { NotificationsService } from "../notifications/notifications.service";
import { CreateSendingIdentityDto } from "./dto/create-sending-identity.dto";
import {
  type SendingIdentityDnsCheckRunRow,
  type SendingIdentityDnsCheckRunsResponse,
  type SendingIdentityDnsRecordRow,
  type SendingIdentityDnsRecordsResponse,
  type SendingIdentityDnsSummaryResponse
} from "./dto/sending-identity-dns-response.dto";
import type {
  ProviderAuthSyncResult,
  ProviderExpectedDnsRecord
} from "./provider-auth-providers/provider-auth-adapter";
import { SendGridAuthenticatedDomainAdapter } from "./provider-auth-providers/sendgrid-authenticated-domain.adapter";
import { buildSendingIdentityDnsSummary } from "./sending-identity-dns-aggregation";
import { SendingIdentityDnsService } from "./sending-identity-dns.service";
import { SendingIdentityDnsVerificationService } from "./sending-identity-dns-verification.service";
import { buildSendingIdentityProviderSummary } from "./sending-identity-provider-auth-aggregation";

@Injectable()
export class SendingIdentitiesService {
  private readonly env = loadAppEnv();

  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly notificationsService: NotificationsService,
    private readonly sendGridProviderAdapter: SendGridAuthenticatedDomainAdapter,
    private readonly sendingIdentityDnsService: SendingIdentityDnsService,
    private readonly sendingIdentityDnsVerificationService: SendingIdentityDnsVerificationService
  ) {}

  async listSendingIdentities() {
    const identities = await prisma.sendingIdentity.findMany({
      orderBy: [{ createdAt: "desc" }]
    });

    return identities.map((identity) => this.withComputed(identity));
  }

  async getSendingIdentity(identityId: string) {
    const identity = await prisma.sendingIdentity.findUnique({ where: { id: identityId } });
    if (!identity) {
      throw new NotFoundException("Sending identity not found");
    }
    return this.withComputed(identity);
  }

  async listDnsRecords(identityId: string): Promise<SendingIdentityDnsRecordsResponse> {
    const identity = await this.assertIdentityExists(identityId);
    const [records, checkRuns] = await Promise.all([
      prisma.sendingIdentityDnsRecord.findMany({
        where: { sendingIdentityId: identityId },
        orderBy: [{ purpose: "asc" }, { host: "asc" }, { createdAt: "asc" }]
      }),
      prisma.sendingIdentityDnsCheckRun.findMany({
        where: { sendingIdentityId: identityId },
        orderBy: [{ startedAt: "desc" }],
        take: 20
      })
    ]);

    return {
      identityId,
      records: records.map((record) => this.toDnsRecordRow(record)),
      summary: this.buildDnsSummary(identity, records, checkRuns)
    };
  }

  async listDnsCheckRuns(identityId: string): Promise<SendingIdentityDnsCheckRunsResponse> {
    const identity = await this.assertIdentityExists(identityId);
    const [records, checkRuns] = await Promise.all([
      prisma.sendingIdentityDnsRecord.findMany({
        where: { sendingIdentityId: identityId },
        orderBy: [{ purpose: "asc" }, { host: "asc" }, { createdAt: "asc" }]
      }),
      prisma.sendingIdentityDnsCheckRun.findMany({
        where: { sendingIdentityId: identityId },
        orderBy: [{ startedAt: "desc" }],
        take: 50
      })
    ]);

    return {
      identityId,
      runs: checkRuns.map((run) => this.toDnsCheckRunRow(run)),
      summary: this.buildDnsSummary(identity, records, checkRuns)
    };
  }

  async getDnsSummary(identityId: string): Promise<SendingIdentityDnsSummaryResponse> {
    const identity = await this.assertIdentityExists(identityId);
    const [records, checkRuns] = await Promise.all([
      prisma.sendingIdentityDnsRecord.findMany({
        where: { sendingIdentityId: identityId },
        orderBy: [{ purpose: "asc" }, { host: "asc" }, { createdAt: "asc" }]
      }),
      prisma.sendingIdentityDnsCheckRun.findMany({
        where: { sendingIdentityId: identityId },
        orderBy: [{ startedAt: "desc" }],
        take: 20
      })
    ]);

    return this.buildDnsSummary(identity, records, checkRuns);
  }

  async getProviderSummary(identityId: string) {
    const identity = await this.assertIdentityExists(identityId);
    const latestSnapshot = await prisma.sendingIdentityProviderAuthSnapshot.findFirst({
      where: { sendingIdentityId: identityId, isLatest: true },
      orderBy: [{ observedAt: "desc" }]
    });

    return {
      identityId,
      provider: buildSendingIdentityProviderSummary(identity),
      latestSnapshot: latestSnapshot
        ? {
            id: latestSnapshot.id,
            providerType: latestSnapshot.providerType,
            providerExternalId: latestSnapshot.providerExternalId,
            providerStatus: latestSnapshot.providerStatus,
            observedAt: latestSnapshot.observedAt.toISOString(),
            reasonCodes: latestSnapshot.reasonCodes,
            payloadEvidence: latestSnapshot.payloadEvidence,
            isLatest: latestSnapshot.isLatest
          }
        : null
    };
  }

  async provisionSendgridProvider(identityId: string, dto: { idempotencyKey?: string } | undefined, context: TenantRequestContext) {
    const identity = await this.assertIdentityExists(identityId);
    const idempotencyKey = this.resolveProviderIdempotencyKey("provision", identityId, dto?.idempotencyKey);
    return this.runSendgridProviderOperation({
      identity,
      idempotencyKey,
      context,
      action: "provision",
      invoke: (input) => this.sendGridProviderAdapter.provisionAuthenticatedDomain(input)
    });
  }

  async syncSendgridProvider(identityId: string, dto: { idempotencyKey?: string } | undefined, context: TenantRequestContext) {
    const identity = await this.assertIdentityExists(identityId);
    const idempotencyKey = this.resolveProviderIdempotencyKey("sync", identityId, dto?.idempotencyKey);
    return this.runSendgridProviderOperation({
      identity,
      idempotencyKey,
      context,
      action: "sync",
      invoke: (input) => this.sendGridProviderAdapter.syncAuthenticatedDomain(input)
    });
  }

  async linkExistingSendgridProvider(
    identityId: string,
    dto: { providerExternalId: string; idempotencyKey?: string },
    context: TenantRequestContext
  ) {
    const identity = await this.assertIdentityExists(identityId);
    const providerExternalId = String(dto.providerExternalId ?? "").trim();
    if (!providerExternalId) {
      throw new NotFoundException("provider_external_id_required");
    }
    const idempotencyKey = this.resolveProviderIdempotencyKey("link-existing", identityId, dto.idempotencyKey);

    return this.runSendgridProviderOperation({
      identity,
      idempotencyKey,
      context,
      action: "link_existing",
      overrideExternalId: providerExternalId,
      invoke: (input) => this.sendGridProviderAdapter.getAuthenticatedDomain(String(input.providerExternalId ?? ""))
    });
  }

  async createSendingIdentity(dto: CreateSendingIdentityDto, context: TenantRequestContext) {
    const created = await prisma.sendingIdentity.create({
      data: {
        clientId: dto.clientId,
        domainType: dto.domainType,
        domainName: dto.domainName,
        fromName: dto.fromName,
        fromEmail: dto.fromEmail,
        provider: dto.provider,
        providerType: this.inferProviderType(dto.provider),
        providerAuthStatus: "UNCONFIGURED",
        status: dto.status ?? SendingIdentityStatus.PROVISIONING,
        spfStatus: dto.spfStatus ?? false,
        dkimStatus: dto.dkimStatus ?? false,
        dmarcStatus: dto.dmarcStatus ?? false,
        unsubscribeMode: dto.unsubscribeMode,
        complaintThreshold: dto.complaintThreshold,
        bounceThreshold: dto.bounceThreshold,
        dailySafeSendCap: dto.dailySafeSendCap,
        warmupState: dto.warmupState,
        reputationStatus: dto.reputationStatus
      }
    });

    await this.writeIdentityEvent(created.id, "identity_created", context, {
      status: created.status,
      domainType: created.domainType,
      domainName: created.domainName,
      provider: created.provider
    });

    return this.withComputed(created);
  }

  async updateSendingIdentity(
    identityId: string,
    dto: Partial<CreateSendingIdentityDto>,
    context: TenantRequestContext
  ) {
    await this.assertIdentityExists(identityId);

    const updated = await prisma.sendingIdentity.update({
      where: { id: identityId },
      data: {
        domainName: dto.domainName,
        fromName: dto.fromName,
        fromEmail: dto.fromEmail,
        provider: dto.provider,
        status: dto.status,
        unsubscribeMode: dto.unsubscribeMode,
        complaintThreshold: dto.complaintThreshold,
        bounceThreshold: dto.bounceThreshold,
        dailySafeSendCap: dto.dailySafeSendCap,
        reputationStatus: dto.reputationStatus,
        warmupState: dto.warmupState
      }
    });

    await this.writeIdentityEvent(updated.id, "identity_updated", context, {
      status: updated.status,
      warmupState: updated.warmupState,
      reputationStatus: updated.reputationStatus
    });

    return this.withComputed(updated);
  }

  async setAuthStatus(
    identityId: string,
    dto: Pick<CreateSendingIdentityDto, "spfStatus" | "dkimStatus" | "dmarcStatus">,
    context: TenantRequestContext
  ) {
    await this.assertIdentityExists(identityId);

    const updated = await prisma.sendingIdentity.update({
      where: { id: identityId },
      data: {
        spfStatus: dto.spfStatus,
        dkimStatus: dto.dkimStatus,
        dmarcStatus: dto.dmarcStatus
      }
    });

    await this.writeIdentityEvent(updated.id, "domain_auth_status_changed", context, {
      spfStatus: updated.spfStatus,
      dkimStatus: updated.dkimStatus,
      dmarcStatus: updated.dmarcStatus
    });

    return this.withComputed(updated);
  }

  async setWarmupState(
    identityId: string,
    dto: Pick<CreateSendingIdentityDto, "warmupState" | "dailySafeSendCap" | "reputationStatus">,
    context: TenantRequestContext
  ) {
    await this.assertIdentityExists(identityId);

    const updated = await prisma.sendingIdentity.update({
      where: { id: identityId },
      data: {
        warmupState: dto.warmupState,
        dailySafeSendCap: dto.dailySafeSendCap,
        reputationStatus: dto.reputationStatus
      }
    });

    await this.writeIdentityEvent(updated.id, "warmup_state_changed", context, {
      warmupState: updated.warmupState,
      dailySafeSendCap: updated.dailySafeSendCap,
      reputationStatus: updated.reputationStatus
    });

    return this.withComputed(updated);
  }

  async transitionLifecycle(
    identityId: string,
    targetStatus: SendingIdentityStatus,
    context: TenantRequestContext,
    options?: { breakGlassReason?: string }
  ) {
    const existing = await this.assertIdentityExists(identityId);

    const [records, checkRuns] = await Promise.all([
      prisma.sendingIdentityDnsRecord.findMany({
        where: { sendingIdentityId: identityId },
        orderBy: [{ purpose: "asc" }, { host: "asc" }, { createdAt: "asc" }]
      }),
      prisma.sendingIdentityDnsCheckRun.findMany({
        where: { sendingIdentityId: identityId },
        orderBy: [{ startedAt: "desc" }],
        take: 20
      })
    ]);

    const dnsSummary = this.buildDnsSummary(existing, records, checkRuns);
    const providerMode = this.resolveProviderMode(existing.provider);
    const providerSummary = buildSendingIdentityProviderSummary(existing);
    const providerGateBlocked =
      targetStatus === SendingIdentityStatus.ACTIVE &&
      providerSummary.providerType === "SENDGRID" &&
      !providerSummary.providerReady;
    const activationBlockedReasonCodes = Array.from(
      new Set([
        ...(targetStatus === SendingIdentityStatus.ACTIVE && !dnsSummary.aggregate.activationGateMet ? dnsSummary.reasonCodes : []),
        ...(providerGateBlocked ? ["sendgrid_provider_not_ready_for_activation", ...providerSummary.providerReasonCodes] : [])
      ])
    );
    const breakGlassReason = String(options?.breakGlassReason ?? "").trim();

    if (
      targetStatus === SendingIdentityStatus.ACTIVE &&
      activationBlockedReasonCodes.length > 0 &&
      breakGlassReason.length === 0
    ) {
      if (providerGateBlocked) {
        await this.eventLedgerService.writeNormalizedEvent({
          entityType: "sending_identity",
          entityId: existing.id,
          eventType: "sending_identity.activation_blocked_provider",
          eventSource: "OPERATOR_ACTION",
          normalizedPayload: {
            context,
            payload: {
              sendingIdentityId: existing.id,
              clientId: existing.clientId,
              providerMode,
              providerType: providerSummary.providerType,
              providerAuthStatus: providerSummary.providerAuthStatus,
              status: existing.status,
              reasonCodes: ["sendgrid_provider_not_ready_for_activation", ...providerSummary.providerReasonCodes],
              source: "lifecycle_activate",
              actor: {
                principalId: context.principalId ?? null,
                principalType: context.principalType ?? null,
                role: context.role ?? null,
                requestedFromSurface: context.requestedFromSurface ?? "unknown"
              }
            }
          }
        });
      }
      await this.eventLedgerService.writeNormalizedEvent({
        entityType: "sending_identity",
        entityId: existing.id,
        eventType: "sending_identity.activation_blocked_dns",
        eventSource: "OPERATOR_ACTION",
        normalizedPayload: {
          context,
          payload: {
            sendingIdentityId: existing.id,
            clientId: existing.clientId,
            providerMode,
            providerType: providerSummary.providerType,
            providerAuthStatus: providerSummary.providerAuthStatus,
            status: existing.status,
            reasonCodes: activationBlockedReasonCodes,
            evidenceRefs: checkRuns.map((run) => run.id).slice(0, 3),
            source: "lifecycle_activate",
            actor: {
              principalId: context.principalId ?? null,
              principalType: context.principalType ?? null,
              role: context.role ?? null,
              requestedFromSurface: context.requestedFromSurface ?? "unknown"
            },
            affectedRecords: records.map((record) => ({
              id: record.id,
              purpose: record.purpose,
              recordType: record.recordType,
              host: record.host,
              status: record.status
            }))
          }
        }
      });
      throw new BadRequestException("activation_gate_blocked_provider_or_dns");
    }

    if (targetStatus === SendingIdentityStatus.ACTIVE && activationBlockedReasonCodes.length === 0) {
      await this.eventLedgerService.writeNormalizedEvent({
        entityType: "sending_identity",
        entityId: existing.id,
        eventType: "sending_identity.activation_ready",
        eventSource: "OPERATOR_ACTION",
        normalizedPayload: {
          context,
          payload: {
            sendingIdentityId: existing.id,
            clientId: existing.clientId,
            providerMode,
            providerType: providerSummary.providerType,
            providerAuthStatus: providerSummary.providerAuthStatus,
            status: existing.status,
            reasonCodes: activationBlockedReasonCodes,
            evidenceRefs: checkRuns.map((run) => run.id).slice(0, 3),
            source: "lifecycle_activate",
            actor: {
              principalId: context.principalId ?? null,
              principalType: context.principalType ?? null,
              role: context.role ?? null,
              requestedFromSurface: context.requestedFromSurface ?? "unknown"
            },
            affectedRecords: records.map((record) => ({
              id: record.id,
              purpose: record.purpose,
              recordType: record.recordType,
              host: record.host,
              status: record.status
            }))
          }
        }
      });
    }

    if (targetStatus === SendingIdentityStatus.ACTIVE && activationBlockedReasonCodes.length > 0 && breakGlassReason.length > 0) {
      if (providerGateBlocked) {
        await this.eventLedgerService.writeNormalizedEvent({
          entityType: "sending_identity",
          entityId: existing.id,
          eventType: "sending_identity.activation_blocked_provider",
          eventSource: "OPERATOR_ACTION",
          normalizedPayload: {
            context,
            payload: {
              sendingIdentityId: existing.id,
              clientId: existing.clientId,
              providerMode,
              providerType: providerSummary.providerType,
              providerAuthStatus: providerSummary.providerAuthStatus,
              status: existing.status,
              breakGlassReason,
              reasonCodes: ["sendgrid_provider_not_ready_for_activation", ...providerSummary.providerReasonCodes],
              source: "lifecycle_activate",
              actor: {
                principalId: context.principalId ?? null,
                principalType: context.principalType ?? null,
                role: context.role ?? null,
                requestedFromSurface: context.requestedFromSurface ?? "unknown"
              }
            }
          }
        });
      }
      await this.eventLedgerService.writeNormalizedEvent({
        entityType: "sending_identity",
        entityId: existing.id,
        eventType: "sending_identity.activation_break_glass_used",
        eventSource: "OPERATOR_ACTION",
        normalizedPayload: {
          context,
          payload: {
            sendingIdentityId: existing.id,
            clientId: existing.clientId,
            providerMode,
            providerType: providerSummary.providerType,
            providerAuthStatus: providerSummary.providerAuthStatus,
            status: existing.status,
            breakGlassReason,
            reasonCodes: activationBlockedReasonCodes,
            evidenceRefs: checkRuns.map((run) => run.id).slice(0, 3),
            source: "lifecycle_activate",
            actor: {
              principalId: context.principalId ?? null,
              principalType: context.principalType ?? null,
              role: context.role ?? null,
              requestedFromSurface: context.requestedFromSurface ?? "unknown"
            }
          }
        }
      });
    }

    const updated = await prisma.sendingIdentity.update({
      where: { id: identityId },
      data: { status: targetStatus }
    });

    const eventType =
      targetStatus === SendingIdentityStatus.ACTIVE
        ? "identity_activated"
        : targetStatus === SendingIdentityStatus.PAUSED
          ? "identity_paused"
          : targetStatus === SendingIdentityStatus.FAILED
            ? "identity_failed"
            : "identity_status_changed";

    await this.writeIdentityEvent(updated.id, eventType, context, {
      status: updated.status
    });

    if (targetStatus === SendingIdentityStatus.FAILED) {
      await this.notificationsService.notifySendingIdentityFailure({
        sendingIdentityId: updated.id,
        clientId: updated.clientId,
        fromEmail: updated.fromEmail,
        domainName: updated.domainName,
        status: updated.status
      });
    }

    return this.withComputed(updated);
  }

  async deleteSendingIdentity(identityId: string, context: TenantRequestContext) {
    const existing = await this.assertIdentityExists(identityId);

    await prisma.sendingIdentity.delete({ where: { id: identityId } });
    await this.writeIdentityEvent(identityId, "identity_deleted", context, {
      domainName: existing.domainName,
      fromEmail: existing.fromEmail
    });

    return { id: identityId, deleted: true };
  }

  private withComputed(identity: Awaited<ReturnType<typeof prisma.sendingIdentity.findUniqueOrThrow>>) {
    const providerSummary = buildSendingIdentityProviderSummary(identity);
    const dnsReady = identity.spfStatus && identity.dkimStatus && identity.dmarcStatus;
    const providerReady = providerSummary.providerType !== "SENDGRID" || providerSummary.providerReady;
    const lifecycleReady =
      identity.status === SendingIdentityStatus.AUTHENTICATED ||
      identity.status === SendingIdentityStatus.WARMING ||
      identity.status === SendingIdentityStatus.ACTIVE;
    const warmupReady = identity.warmupState === WarmupState.WARMING || identity.warmupState === WarmupState.WARMED;
    const reputationReady = identity.reputationStatus !== ReputationStatus.CRITICAL;
    const launchReady = lifecycleReady && dnsReady && providerReady && warmupReady && reputationReady;
    const sendEligible = identity.status === SendingIdentityStatus.ACTIVE && dnsReady && providerReady && warmupReady && reputationReady;

    return {
      ...identity,
      providerSummary,
      dnsReady,
      providerReady,
      launchReady,
      sendEligible
    };
  }

  private async assertIdentityExists(identityId: string) {
    const identity = await prisma.sendingIdentity.findUnique({ where: { id: identityId } });
    if (!identity) {
      throw new NotFoundException("Sending identity not found");
    }
    return identity;
  }

  private toDnsRecordRow(
    record: Awaited<ReturnType<typeof prisma.sendingIdentityDnsRecord.findFirstOrThrow>>
  ): SendingIdentityDnsRecordRow {
    return {
      id: record.id,
      sendingIdentityId: record.sendingIdentityId,
      recordType: record.recordType,
      purpose: record.purpose,
      host: record.host,
      expectedValue: record.expectedValue,
      providerRecordId: record.providerRecordId,
      status: record.status,
      lastCheckedAt: record.lastCheckedAt?.toISOString() ?? null,
      ttlSeconds: record.ttlSeconds,
      evidence: record.evidence,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString()
    };
  }

  private toDnsCheckRunRow(
    run: Awaited<ReturnType<typeof prisma.sendingIdentityDnsCheckRun.findFirstOrThrow>>
  ): SendingIdentityDnsCheckRunRow {
    return {
      id: run.id,
      sendingIdentityId: run.sendingIdentityId,
      runKey: run.runKey,
      startedAt: run.startedAt.toISOString(),
      finishedAt: run.finishedAt?.toISOString() ?? null,
      status: run.status,
      reasonCodes: run.reasonCodes,
      resolverOutput: run.resolverOutput,
      initiatedBy: run.initiatedBy,
      createdAt: run.createdAt.toISOString(),
      updatedAt: run.updatedAt.toISOString()
    };
  }

  private buildDnsSummary(
    identity: Awaited<ReturnType<typeof prisma.sendingIdentity.findUniqueOrThrow>>,
    records: Awaited<ReturnType<typeof prisma.sendingIdentityDnsRecord.findMany>>,
    checkRuns: Awaited<ReturnType<typeof prisma.sendingIdentityDnsCheckRun.findMany>>
  ): SendingIdentityDnsSummaryResponse {
    const dnsSummary = buildSendingIdentityDnsSummary({
      identity: {
        status: identity.status,
        spfStatus: identity.spfStatus,
        dkimStatus: identity.dkimStatus,
        dmarcStatus: identity.dmarcStatus,
        warmupState: identity.warmupState,
        reputationStatus: identity.reputationStatus
      },
      records,
      checkRuns
    });

    return {
      ...dnsSummary,
      provider: buildSendingIdentityProviderSummary(identity)
    };
  }

  async seedDefaultDnsRecords(identityId: string) {
    const identity = await this.assertIdentityExists(identityId);
    const dmarcRuaMailbox = this.resolveDmarcRuaMailbox(identity.domainName);

    await prisma.sendingIdentityDnsRecord.createMany({
      data: [
        {
          sendingIdentityId: identity.id,
          recordType: "TXT",
          purpose: SendingIdentityDnsRecordPurpose.SPF,
          host: identity.domainName,
          expectedValue: "v=spf1 include:sendgrid.net ~all",
          status: identity.spfStatus ? SendingIdentityDnsRecordStatus.VERIFIED : SendingIdentityDnsRecordStatus.PENDING,
          evidence: { seededFromLegacy: true, legacyField: "spfStatus" }
        },
        {
          sendingIdentityId: identity.id,
          recordType: "CNAME",
          purpose: SendingIdentityDnsRecordPurpose.DKIM,
          host: `s1._domainkey.${identity.domainName}`,
          expectedValue: "pending-provider-target.example.invalid",
          status: identity.dkimStatus ? SendingIdentityDnsRecordStatus.VERIFIED : SendingIdentityDnsRecordStatus.PENDING,
          evidence: { seededFromLegacy: true, legacyField: "dkimStatus" }
        },
        {
          sendingIdentityId: identity.id,
          recordType: "TXT",
          purpose: SendingIdentityDnsRecordPurpose.DMARC,
          host: `_dmarc.${identity.domainName}`,
          expectedValue: `v=DMARC1; p=none; rua=mailto:${dmarcRuaMailbox}`,
          status: identity.dmarcStatus ? SendingIdentityDnsRecordStatus.VERIFIED : SendingIdentityDnsRecordStatus.PENDING,
          evidence: { seededFromLegacy: true, legacyField: "dmarcStatus" }
        }
      ],
      skipDuplicates: true
    });

    await prisma.sendingIdentityDnsCheckRun.create({
      data: {
        sendingIdentityId: identity.id,
        status: SendingIdentityDnsCheckRunStatus.SUCCEEDED,
        reasonCodes: ["DNS_LEGACY_BACKFILL_SEEDED"],
        initiatedBy: "step90-migration-compatible-seed",
        resolverOutput: {
          seededFromLegacy: true
        }
      }
    });
  }

  private resolveDmarcRuaMailbox(domainName: string): string {
    const configured = String((this.env as Record<string, unknown>).DEFAULT_DMARC_RUA_MAILBOX ?? "")
      .trim()
      .toLowerCase();
    if (configured.includes("@")) {
      return configured;
    }
    return `dmarc@${this.normalizeDomainHost(domainName)}`;
  }

  private normalizeDomainHost(input: string): string {
    return String(input ?? "")
      .trim()
      .toLowerCase()
      .replace(/\.+$/, "");
  }

  private async writeIdentityEvent(
    entityId: string,
    action: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "sending_identity",
      entityId,
      eventType: moduleScope("sending-identities", action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });
  }

  private resolveProviderMode(providerRaw: string): "MANUAL" | "CLOUDFLARE" | "ROUTE53" {
    const value = String(providerRaw || "").trim().toLowerCase();
    if (value.includes("cloudflare")) return "CLOUDFLARE";
    if (value.includes("route53") || value.includes("aws")) return "ROUTE53";
    return "MANUAL";
  }

  private inferProviderType(providerRaw: string): "NONE" | "SENDGRID" {
    const value = String(providerRaw || "").trim().toLowerCase();
    if (value.includes("sendgrid")) return "SENDGRID";
    return "NONE";
  }

  private resolveProviderIdempotencyKey(
    action: "provision" | "sync" | "link-existing",
    identityId: string,
    input: string | undefined
  ): string {
    const value = String(input ?? "").trim();
    if (value.length > 0) return value;
    return `provider-${action}-${identityId}-${Date.now()}`;
  }

  private async runSendgridProviderOperation(input: {
    identity: Awaited<ReturnType<typeof prisma.sendingIdentity.findUniqueOrThrow>>;
    idempotencyKey: string;
    context: TenantRequestContext;
    action: "provision" | "sync" | "link_existing";
    overrideExternalId?: string;
    invoke: (payload: {
      sendingIdentityId: string;
      domainName: string;
      fromEmail: string;
      providerExternalId: string | null;
      idempotencyKey: string;
    }) => Promise<ProviderAuthSyncResult>;
  }) {
    const providerType = input.identity.providerType === "SENDGRID" ? "SENDGRID" : this.inferProviderType(input.identity.provider);
    if (providerType !== "SENDGRID") {
      const disabled = this.makeDisabledResult("sendgrid_provider_type_unsupported", {
        providerType,
        providerLabel: input.identity.provider,
        action: input.action
      });
      const updated = await this.persistProviderState(input.identity, disabled);
      await this.writeProviderEvent(input.identity.id, `sending_identity.provider_sendgrid_${input.action}_failed`, input.context, disabled);
      return {
        identityId: input.identity.id,
        provider: buildSendingIdentityProviderSummary(updated),
        disabled: true,
        reasonCodes: disabled.reasonCodes
      };
    }

    const availability = this.evaluateSendgridAvailability();
    if (!availability.enabled) {
      const disabled = this.makeDisabledResult(availability.reasonCodes[0] ?? "sendgrid_provider_unconfigured", {
        reasonCodes: availability.reasonCodes,
        action: input.action
      });
      const updated = await this.persistProviderState(input.identity, disabled);
      await this.writeProviderEvent(input.identity.id, `sending_identity.provider_sendgrid_${input.action}_failed`, input.context, disabled);
      return {
        identityId: input.identity.id,
        provider: buildSendingIdentityProviderSummary(updated),
        disabled: true,
        reasonCodes: disabled.reasonCodes
      };
    }

    if (input.action === "provision") {
      await this.writeProviderEvent(
        input.identity.id,
        "sending_identity.provider_sendgrid_provision_requested",
        input.context,
        {
          providerExternalId: input.identity.providerExternalId,
          providerAuthStatus: input.identity.providerAuthStatus,
          reasonCodes: [],
          checkedAt: new Date(),
          verifiedAt: input.identity.providerVerifiedAt,
          expectedDnsRecords: [],
          payloadEvidence: {
            action: input.action,
            idempotencyKey: input.idempotencyKey,
            source: "provider_operation_requested"
          }
        }
      );
    }

    let result = await input.invoke({
      sendingIdentityId: input.identity.id,
      domainName: input.identity.domainName,
      fromEmail: input.identity.fromEmail,
      providerExternalId: input.overrideExternalId ?? input.identity.providerExternalId,
      idempotencyKey: input.idempotencyKey
    });

    if (input.action === "provision" && (result.reasonCodes ?? []).includes("sendgrid_provider_domain_already_exists")) {
      const evidence = (result.payloadEvidence ?? {}) as Record<string, unknown>;
      const payload = (evidence.payload ?? {}) as Record<string, unknown>;
      const autoLinkEnabled = (this.env as Record<string, unknown>).SENDGRID_AUTO_LINK_EXISTING_ON_DUPLICATE_DOMAIN === true;

      let autoLinkAttempted = false;
      let autoLinkMatched = false;
      let autoLinkAmbiguous = false;
      let autoLinkFallbackReason: string | null = null;
      let matchedExternalId: string | null = null;
      let discoveredCandidates: Array<{ providerExternalId: string; domain: string; subdomain: string | null }> = [];

      if (autoLinkEnabled) {
        autoLinkAttempted = true;
        const discovery = await this.sendGridProviderAdapter.discoverExistingAuthenticatedDomainMatch({
          domainName: input.identity.domainName,
          subdomain: typeof payload.subdomain === "string" ? payload.subdomain : "em"
        });

        discoveredCandidates = discovery.matchedCandidates;

        await this.eventLedgerService.writeNormalizedEvent({
          entityType: "sending_identity",
          entityId: input.identity.id,
          eventType: "sending_identity.sendgrid_provider_existing_domain_discovered",
          eventSource: "OPERATOR_ACTION",
          normalizedPayload: {
            context: input.context,
            payload: {
              sendingIdentityId: input.identity.id,
              domain: input.identity.domainName,
              subdomain: typeof payload.subdomain === "string" ? payload.subdomain : "em",
              matchCount: discovery.matchCount,
              matchedCandidates: discovery.matchedCandidates,
              providerStatusCode: discovery.providerStatusCode,
              providerMessage: discovery.providerMessage,
              reasonCode: discovery.reasonCode
            }
          }
        });

        if (discovery.matched && discovery.matchProviderExternalId) {
          autoLinkMatched = true;
          matchedExternalId = discovery.matchProviderExternalId;

          await this.eventLedgerService.writeNormalizedEvent({
            entityType: "sending_identity",
            entityId: input.identity.id,
            eventType: "sending_identity.sendgrid_provider_existing_domain_auto_linked",
            eventSource: "OPERATOR_ACTION",
            normalizedPayload: {
              context: input.context,
              payload: {
                sendingIdentityId: input.identity.id,
                domain: input.identity.domainName,
                subdomain: typeof payload.subdomain === "string" ? payload.subdomain : "em",
                providerExternalId: discovery.matchProviderExternalId,
                matchCount: discovery.matchCount
              }
            }
          });

          result = await this.sendGridProviderAdapter.getAuthenticatedDomain(discovery.matchProviderExternalId);
          result = {
            ...result,
            reasonCodes: Array.from(new Set([...(result.reasonCodes ?? []), "sendgrid_provider_existing_domain_auto_linked"])),
            payloadEvidence: {
              ...(result.payloadEvidence ?? {}),
              autoLink: {
                enabled: true,
                attempted: true,
                matched: true,
                ambiguous: false,
                fallbackReason: null,
                providerExternalId: discovery.matchProviderExternalId,
                matchCount: discovery.matchCount,
                matchedCandidates: discovery.matchedCandidates
              }
            }
          };
        } else {
          autoLinkAmbiguous = discovery.ambiguous;
          autoLinkFallbackReason = discovery.ambiguous ? "ambiguous_matches" : "no_matches";

          await this.eventLedgerService.writeNormalizedEvent({
            entityType: "sending_identity",
            entityId: input.identity.id,
            eventType: "sending_identity.sendgrid_provider_existing_domain_auto_link_skipped",
            eventSource: "OPERATOR_ACTION",
            normalizedPayload: {
              context: input.context,
              payload: {
                sendingIdentityId: input.identity.id,
                domain: input.identity.domainName,
                subdomain: typeof payload.subdomain === "string" ? payload.subdomain : "em",
                autoLinkAmbiguous,
                fallbackReason: autoLinkFallbackReason,
                matchCount: discovery.matchCount,
                matchedCandidates: discovery.matchedCandidates
              }
            }
          });
        }
      } else {
        autoLinkFallbackReason = "feature_disabled";
      }

      if (autoLinkMatched) {
        const driftEvidence = await this.buildProviderDnsDriftEvidence(input.identity.id, result.expectedDnsRecords);
        const reconcileSummary = await this.sendingIdentityDnsService.reconcileProviderExpectedDnsRecords({
          sendingIdentityId: input.identity.id,
          providerType: "SENDGRID",
          expectedDnsRecords: result.expectedDnsRecords,
          sourceMetadata: {
            source: "step104_existing_domain_auto_link_reconcile",
            providerAction: input.action,
            idempotencyKey: input.idempotencyKey,
            providerExternalId: result.providerExternalId
          }
        });

        await this.eventLedgerService.writeNormalizedEvent({
          entityType: "sending_identity",
          entityId: input.identity.id,
          eventType: "sending_identity.provider_dns_reconciled",
          eventSource: "OPERATOR_ACTION",
          normalizedPayload: {
            context: input.context,
            payload: {
              sendingIdentityId: input.identity.id,
              providerType: "SENDGRID",
              providerAction: "link_existing",
              idempotencyKey: input.idempotencyKey,
              counts: {
                created: reconcileSummary.createdCount,
                updated: reconcileSummary.updatedCount,
                unchanged: reconcileSummary.unchangedCount,
                replaced: reconcileSummary.replacedCount
              },
              affectedRecordIds: reconcileSummary.affectedRecordIds,
              expectedRecordCount: result.expectedDnsRecords.length,
              source: "provider_sync_cycle"
            }
          }
        });

        let verificationOutcome:
          | {
              status: SendingIdentityDnsCheckRunStatus;
              checkRunId: string;
              reasonCodes: string[];
            }
          | {
              status: "FAILED";
              checkRunId: null;
              reasonCodes: string[];
              error: string;
            };

        try {
          const verification = await this.sendingIdentityDnsVerificationService.verifyRecords(
            input.identity.id,
            {
              idempotencyKey: `provider-reconcile-verify-${input.identity.id}-${Date.now()}`,
              correlationId: `provider-reconcile-${input.identity.id}`,
              source: "worker",
              force: true
            },
            input.context
          );

          verificationOutcome = {
            status: verification.status,
            checkRunId: verification.checkRunId,
            reasonCodes: verification.reasonCodes
          };

          if (verification.status !== SendingIdentityDnsCheckRunStatus.SUCCEEDED) {
            await this.eventLedgerService.writeNormalizedEvent({
              entityType: "sending_identity",
              entityId: input.identity.id,
              eventType: "sending_identity.provider_dns_reconcile_failed",
              eventSource: "SYSTEM_RULE",
              normalizedPayload: {
                context: input.context,
                payload: {
                  sendingIdentityId: input.identity.id,
                  providerType: "SENDGRID",
                  failureReason: "verification_not_succeeded",
                  verificationStatus: verification.status,
                  verificationCheckRunId: verification.checkRunId,
                  verificationReasonCodes: verification.reasonCodes,
                  counts: {
                    created: reconcileSummary.createdCount,
                    updated: reconcileSummary.updatedCount,
                    unchanged: reconcileSummary.unchangedCount,
                    replaced: reconcileSummary.replacedCount
                  }
                }
              }
            });
          }
        } catch (error) {
          verificationOutcome = {
            status: "FAILED",
            checkRunId: null,
            reasonCodes: ["sendgrid_provider_dns_reconcile_verify_failed"],
            error: error instanceof Error ? error.message : String(error)
          };

          await this.eventLedgerService.writeNormalizedEvent({
            entityType: "sending_identity",
            entityId: input.identity.id,
            eventType: "sending_identity.provider_dns_reconcile_failed",
            eventSource: "SYSTEM_RULE",
            normalizedPayload: {
              context: input.context,
              payload: {
                sendingIdentityId: input.identity.id,
                providerType: "SENDGRID",
                failureReason: "verification_threw",
                error: verificationOutcome.error,
                counts: {
                  created: reconcileSummary.createdCount,
                  updated: reconcileSummary.updatedCount,
                  unchanged: reconcileSummary.unchangedCount,
                  replaced: reconcileSummary.replacedCount
                }
              }
            }
          });
        }

        const reasonCodes = Array.from(
          new Set([
            ...(result.reasonCodes ?? []),
            ...(driftEvidence.driftDetected ? ["sendgrid_provider_dns_drift_detected"] : []),
            ...(verificationOutcome.status === "FAILED"
              ? ["sendgrid_provider_dns_reconcile_verify_failed"]
              : verificationOutcome.status !== SendingIdentityDnsCheckRunStatus.SUCCEEDED
                ? ["sendgrid_provider_dns_reconcile_verify_partial", ...verificationOutcome.reasonCodes]
                : [])
          ])
        );

        result = {
          ...result,
          reasonCodes,
          payloadEvidence: {
            ...(result.payloadEvidence ?? {}),
            expectedDnsRecords: result.expectedDnsRecords,
            dnsReconcile: {
              created: reconcileSummary.createdCount,
              updated: reconcileSummary.updatedCount,
              unchanged: reconcileSummary.unchangedCount,
              replaced: reconcileSummary.replacedCount,
              affectedRecordIds: reconcileSummary.affectedRecordIds,
              normalizedRecords: reconcileSummary.normalizedRecords
            },
            verification: verificationOutcome,
            dnsDrift: driftEvidence,
            action: "link_existing",
            idempotencyKey: input.idempotencyKey,
            autoLink: {
              enabled: autoLinkEnabled,
              attempted: autoLinkAttempted,
              matched: autoLinkMatched,
              ambiguous: autoLinkAmbiguous,
              fallbackReason: autoLinkFallbackReason,
              providerExternalId: matchedExternalId,
              matchedCandidates: discoveredCandidates
            }
          }
        };

        const updated = await this.persistProviderState(input.identity, result);
        await this.writeProviderEvent(input.identity.id, "sending_identity.provider_sendgrid_sync_completed", input.context, result);

        return {
          identityId: input.identity.id,
          provider: buildSendingIdentityProviderSummary(updated),
          disabled: false,
          reasonCodes: result.reasonCodes,
          driftEvidence
        };
      }

      await this.eventLedgerService.writeNormalizedEvent({
        entityType: "sending_identity",
        entityId: input.identity.id,
        eventType: "sending_identity.sendgrid_provider_provision_failed_duplicate_domain",
        eventSource: "OPERATOR_ACTION",
        normalizedPayload: {
          context: input.context,
          payload: {
            sendingIdentityId: input.identity.id,
            domain: String(payload.domain ?? input.identity.domainName),
            subdomain: typeof payload.subdomain === "string" ? payload.subdomain : null,
            reasonCode: "sendgrid_provider_domain_already_exists",
            providerStatusCode: evidence.statusCode ?? null,
            providerMessage: typeof evidence.providerMessage === "string" ? evidence.providerMessage : null,
            remediationHint:
              typeof evidence.remediationHint === "string"
                ? evidence.remediationHint
                : "Use link-existing with the existing authenticated domain ID.",
            remediationAction:
              typeof evidence.remediationAction === "string" ? evidence.remediationAction : "LINK_EXISTING_AUTHENTICATED_DOMAIN",
            providerErrors: Array.isArray(evidence.errors) ? evidence.errors : [],
            autoLink: {
              enabled: autoLinkEnabled,
              attempted: autoLinkAttempted,
              matched: autoLinkMatched,
              ambiguous: autoLinkAmbiguous,
              fallbackReason: autoLinkFallbackReason,
              providerExternalId: matchedExternalId,
              matchedCandidates: discoveredCandidates
            }
          }
        }
      });

      result = {
        ...result,
        payloadEvidence: {
          ...(result.payloadEvidence ?? {}),
          autoLink: {
            enabled: autoLinkEnabled,
            attempted: autoLinkAttempted,
            matched: autoLinkMatched,
            ambiguous: autoLinkAmbiguous,
            fallbackReason: autoLinkFallbackReason,
            providerExternalId: matchedExternalId,
            matchedCandidates: discoveredCandidates
          }
        }
      };

      const updated = await this.persistProviderState(input.identity, result);
      await this.writeProviderEvent(input.identity.id, "sending_identity.provider_sendgrid_provision_failed", input.context, result);

      return {
        identityId: input.identity.id,
        provider: buildSendingIdentityProviderSummary(updated),
        disabled: false,
        reasonCodes: result.reasonCodes
      };
    }

    const driftEvidence = await this.buildProviderDnsDriftEvidence(input.identity.id, result.expectedDnsRecords);
    const reconcileSummary = await this.sendingIdentityDnsService.reconcileProviderExpectedDnsRecords({
      sendingIdentityId: input.identity.id,
      providerType: "SENDGRID",
      expectedDnsRecords: result.expectedDnsRecords,
      sourceMetadata: {
        source: "step100_provider_expected_dns_reconcile",
        providerAction: input.action,
        idempotencyKey: input.idempotencyKey,
        providerExternalId: result.providerExternalId
      }
    });

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "sending_identity",
      entityId: input.identity.id,
      eventType: "sending_identity.provider_dns_reconciled",
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context: input.context,
        payload: {
          sendingIdentityId: input.identity.id,
          providerType: "SENDGRID",
          providerAction: input.action,
          idempotencyKey: input.idempotencyKey,
          counts: {
            created: reconcileSummary.createdCount,
            updated: reconcileSummary.updatedCount,
            unchanged: reconcileSummary.unchangedCount,
            replaced: reconcileSummary.replacedCount
          },
          affectedRecordIds: reconcileSummary.affectedRecordIds,
          expectedRecordCount: result.expectedDnsRecords.length,
          source: "provider_sync_cycle"
        }
      }
    });

    let verificationOutcome:
      | {
          status: SendingIdentityDnsCheckRunStatus;
          checkRunId: string;
          reasonCodes: string[];
        }
      | {
          status: "FAILED";
          checkRunId: null;
          reasonCodes: string[];
          error: string;
        };

    try {
      const verification = await this.sendingIdentityDnsVerificationService.verifyRecords(
        input.identity.id,
        {
          idempotencyKey: `provider-reconcile-verify-${input.identity.id}-${Date.now()}`,
          correlationId: `provider-reconcile-${input.identity.id}`,
          source: "worker",
          force: true
        },
        input.context
      );

      verificationOutcome = {
        status: verification.status,
        checkRunId: verification.checkRunId,
        reasonCodes: verification.reasonCodes
      };

      if (verification.status !== SendingIdentityDnsCheckRunStatus.SUCCEEDED) {
        await this.eventLedgerService.writeNormalizedEvent({
          entityType: "sending_identity",
          entityId: input.identity.id,
          eventType: "sending_identity.provider_dns_reconcile_failed",
          eventSource: "SYSTEM_RULE",
          normalizedPayload: {
            context: input.context,
            payload: {
              sendingIdentityId: input.identity.id,
              providerType: "SENDGRID",
              failureReason: "verification_not_succeeded",
              verificationStatus: verification.status,
              verificationCheckRunId: verification.checkRunId,
              verificationReasonCodes: verification.reasonCodes,
              counts: {
                created: reconcileSummary.createdCount,
                updated: reconcileSummary.updatedCount,
                unchanged: reconcileSummary.unchangedCount,
                replaced: reconcileSummary.replacedCount
              }
            }
          }
        });
      }
    } catch (error) {
      verificationOutcome = {
        status: "FAILED",
        checkRunId: null,
        reasonCodes: ["sendgrid_provider_dns_reconcile_verify_failed"],
        error: error instanceof Error ? error.message : String(error)
      };

      await this.eventLedgerService.writeNormalizedEvent({
        entityType: "sending_identity",
        entityId: input.identity.id,
        eventType: "sending_identity.provider_dns_reconcile_failed",
        eventSource: "SYSTEM_RULE",
        normalizedPayload: {
          context: input.context,
          payload: {
            sendingIdentityId: input.identity.id,
            providerType: "SENDGRID",
            failureReason: "verification_threw",
            error: verificationOutcome.error,
            counts: {
              created: reconcileSummary.createdCount,
              updated: reconcileSummary.updatedCount,
              unchanged: reconcileSummary.unchangedCount,
              replaced: reconcileSummary.replacedCount
            }
          }
        }
      });
    }
    const reasonCodes = Array.from(
      new Set([
        ...(result.reasonCodes ?? []),
        ...(driftEvidence.driftDetected ? ["sendgrid_provider_dns_drift_detected"] : []),
        ...(verificationOutcome.status === "FAILED"
          ? ["sendgrid_provider_dns_reconcile_verify_failed"]
          : verificationOutcome.status !== SendingIdentityDnsCheckRunStatus.SUCCEEDED
            ? ["sendgrid_provider_dns_reconcile_verify_partial", ...verificationOutcome.reasonCodes]
            : [])
      ])
    );
    result = {
      ...result,
      reasonCodes,
      payloadEvidence: {
        ...(result.payloadEvidence ?? {}),
        expectedDnsRecords: result.expectedDnsRecords,
        dnsReconcile: {
          created: reconcileSummary.createdCount,
          updated: reconcileSummary.updatedCount,
          unchanged: reconcileSummary.unchangedCount,
          replaced: reconcileSummary.replacedCount,
          affectedRecordIds: reconcileSummary.affectedRecordIds,
          normalizedRecords: reconcileSummary.normalizedRecords
        },
        verification: verificationOutcome,
        dnsDrift: driftEvidence,
        action: input.action,
        idempotencyKey: input.idempotencyKey
      }
    };

    const updated = await this.persistProviderState(input.identity, result);
    const eventType =
      input.action === "provision"
        ? "sending_identity.provider_sendgrid_provision_completed"
        : input.action === "link_existing"
          ? "sending_identity.provider_sendgrid_sync_completed"
          : result.providerAuthStatus === "FAILED"
          ? "sending_identity.provider_sendgrid_sync_failed"
          : "sending_identity.provider_sendgrid_sync_completed";

    await this.writeProviderEvent(input.identity.id, eventType, input.context, result);

    return {
      identityId: input.identity.id,
      provider: buildSendingIdentityProviderSummary(updated),
      disabled: false,
      reasonCodes: result.reasonCodes,
      driftEvidence
    };
  }

  private evaluateSendgridAvailability(): { enabled: boolean; reasonCodes: string[] } {
    const enabled = (this.env as Record<string, unknown>).SENDGRID_AUTH_DOMAIN_SYNC_ENABLED === true;
    if (!enabled) {
      return { enabled: false, reasonCodes: ["sendgrid_provider_feature_disabled"] };
    }

    const apiKey = String(this.env.SENDGRID_API_KEY ?? "").trim();
    if (!apiKey) {
      return { enabled: false, reasonCodes: ["sendgrid_provider_unconfigured"] };
    }
    if (!apiKey.startsWith("SG.")) {
      return { enabled: false, reasonCodes: ["sendgrid_provider_config_incomplete"] };
    }
    return { enabled: true, reasonCodes: [] };
  }

  private makeDisabledResult(reasonCode: string, payloadEvidence: Record<string, unknown>): ProviderAuthSyncResult {
    return {
      providerExternalId: null,
      providerAuthStatus: "UNCONFIGURED",
      reasonCodes: [reasonCode],
      checkedAt: new Date(),
      verifiedAt: null,
      expectedDnsRecords: [],
      payloadEvidence
    };
  }

  private async persistProviderState(
    identity: Awaited<ReturnType<typeof prisma.sendingIdentity.findUniqueOrThrow>>,
    result: ProviderAuthSyncResult
  ) {
    const reasonCodes = Array.from(new Set(result.reasonCodes ?? []));
    const providerFailureReasonCode =
      result.providerAuthStatus === "FAILED" || result.providerAuthStatus === "UNCONFIGURED"
        ? (reasonCodes[0] ?? null)
        : null;

    return prisma.$transaction(async (tx) => {
      await tx.sendingIdentityProviderAuthSnapshot.updateMany({
        where: { sendingIdentityId: identity.id, isLatest: true },
        data: { isLatest: false }
      });

      const updated = await tx.sendingIdentity.update({
        where: { id: identity.id },
        data: {
          providerType: "SENDGRID",
          providerAuthStatus: result.providerAuthStatus,
          providerExternalId: result.providerExternalId,
          providerLastCheckedAt: result.checkedAt,
          providerVerifiedAt: result.verifiedAt,
          providerFailureReasonCode,
          providerMetadata: result.payloadEvidence as Prisma.InputJsonValue
        }
      });

      await tx.sendingIdentityProviderAuthSnapshot.create({
        data: {
          sendingIdentityId: identity.id,
          providerType: "SENDGRID",
          providerExternalId: result.providerExternalId,
          providerStatus: result.providerAuthStatus,
          observedAt: result.checkedAt,
          reasonCodes,
          payloadEvidence: result.payloadEvidence as Prisma.InputJsonValue,
          isLatest: true
        }
      });

      return updated;
    });
  }

  private async buildProviderDnsDriftEvidence(identityId: string, expected: ProviderExpectedDnsRecord[]) {
    const existing = await prisma.sendingIdentityDnsRecord.findMany({
      where: { sendingIdentityId: identityId },
      orderBy: [{ purpose: "asc" }, { host: "asc" }]
    });

    const actualByHostType = new Map<string, string>();
    for (const row of existing) {
      actualByHostType.set(`${row.host.toLowerCase()}::${row.recordType.toUpperCase()}`, row.expectedValue);
    }

    const missingOrMismatch = expected
      .map((entry) => {
        const key = `${entry.host.toLowerCase()}::${entry.recordType.toUpperCase()}`;
        const current = actualByHostType.get(key);
        return {
          host: entry.host,
          recordType: entry.recordType,
          expectedValue: entry.expectedValue,
          actualValue: current ?? null,
          matched: current === entry.expectedValue
        };
      })
      .filter((entry) => !entry.matched);

    return {
      driftDetected: missingOrMismatch.length > 0,
      missingOrMismatch,
      comparedCount: expected.length
    };
  }

  private async writeProviderEvent(
    identityId: string,
    eventType: string,
    context: TenantRequestContext,
    result: ProviderAuthSyncResult
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "sending_identity",
      entityId: identityId,
      eventType,
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload: {
          sendingIdentityId: identityId,
          providerExternalId: result.providerExternalId,
          providerStatus: result.providerAuthStatus,
          reasonCodes: result.reasonCodes,
          expectedDnsRecords: result.expectedDnsRecords,
          evidence: result.payloadEvidence
        }
      }
    });
  }
}
