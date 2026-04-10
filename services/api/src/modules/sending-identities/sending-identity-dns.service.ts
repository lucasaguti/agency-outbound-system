import { Injectable, NotFoundException } from "@nestjs/common";
import {
  Prisma,
  SendingIdentityDnsProviderMode,
  SendingIdentityDnsProvisioningStatus,
  SendingIdentityDnsRecordPurpose,
  SendingIdentityDnsRecordStatus,
  SendingIdentityDnsRecordType,
  prisma
} from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import type { ProvisionSendingIdentityDnsDto } from "./dto/provision-sending-identity-dns.dto";
import type {
  ProvisionSendingIdentityDnsResponse,
  SendingIdentityDnsProvisioningSessionResponse
} from "./dto/sending-identity-dns-provisioning.dto";
import {
  type DnsProviderAdapter,
  type DnsProviderProvisionInput,
  type DnsProvisioningRecordInput
} from "./dns-providers/dns-provider-adapter";
import { CloudflareDnsProviderAdapter } from "./dns-providers/cloudflare-dns-provider.adapter";
import { ManualDnsProviderAdapter } from "./dns-providers/manual-dns-provider.adapter";
import { Route53DnsProviderAdapter } from "./dns-providers/route53-dns-provider.adapter";

@Injectable()
export class SendingIdentityDnsService {
  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly manualAdapter: ManualDnsProviderAdapter,
    private readonly cloudflareAdapter: CloudflareDnsProviderAdapter,
    private readonly route53Adapter: Route53DnsProviderAdapter
  ) {}

  async provisionRecords(
    identityId: string,
    dto: ProvisionSendingIdentityDnsDto | undefined,
    context: TenantRequestContext
  ): Promise<ProvisionSendingIdentityDnsResponse> {
    const identity = await this.assertIdentityExists(identityId);
    const providerMode = this.resolveProviderMode(identity.provider);
    const idempotencyKey = this.resolveIdempotencyKey(dto?.idempotencyKey, identityId);

    const existing = await prisma.sendingIdentityDnsProvisioningSession.findUnique({
      where: {
        sendingIdentityId_idempotencyKey: {
          sendingIdentityId: identity.id,
          idempotencyKey
        }
      }
    });

    if (existing) {
      const records = await prisma.sendingIdentityDnsRecord.findMany({ where: { sendingIdentityId: identity.id }, orderBy: [{ createdAt: "asc" }] });
      return {
        identityId: identity.id,
        providerMode: existing.providerMode,
        idempotencyKey,
        session: this.toProvisioningSessionRow(existing),
        affectedRecordIds: records.map((record) => record.id),
        reasonCodes: Array.from(new Set([...(existing.reasonCodes ?? []), "DNS_PROVISIONING_IDEMPOTENT_REPLAY"])),
        manualInstructions: this.readManualInstructions(existing)
      };
    }

    const expectedRecords = this.buildExpectedRecords(identity);
    const records = await Promise.all(
      expectedRecords.map((expected) =>
        prisma.sendingIdentityDnsRecord.upsert({
          where: {
            sendingIdentityId_purpose_host: {
              sendingIdentityId: identity.id,
              purpose: expected.purpose,
              host: expected.host
            }
          },
          create: {
            sendingIdentityId: identity.id,
            recordType: expected.recordType,
            purpose: expected.purpose,
            host: expected.host,
            expectedValue: expected.expectedValue,
            status: SendingIdentityDnsRecordStatus.PENDING,
            evidence: {
              source: "step91_provisioning_expected_record"
            }
          },
          update: {
            recordType: expected.recordType,
            expectedValue: expected.expectedValue,
            evidence: {
              source: "step91_provisioning_expected_record"
            }
          }
        })
      )
    );

    const session = await prisma.sendingIdentityDnsProvisioningSession.create({
      data: {
        sendingIdentityId: identity.id,
        providerMode,
        idempotencyKey,
        status: SendingIdentityDnsProvisioningStatus.RUNNING,
        metadata: {
          providerLabel: identity.provider,
          supportsAutoProvisioning: this.resolveAdapter(providerMode).supportsAutoProvisioning()
        }
      }
    });

    await this.writeDnsEvent(identity.id, "sending_identity.dns_provision_requested", context, {
      sendingIdentityId: identity.id,
      clientId: identity.clientId,
      providerMode,
      idempotencyKey,
      sessionId: session.id,
      reasonCodes: ["DNS_PROVISION_REQUESTED"],
      evidenceRefs: [session.id],
      source: "provision_api",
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
    });

    const adapterInput: DnsProviderProvisionInput = {
      sendingIdentityId: identity.id,
      domainName: identity.domainName,
      providerLabel: identity.provider,
      idempotencyKey,
      records: records.map((record) => ({
        id: record.id,
        purpose: record.purpose,
        recordType: record.recordType,
        host: record.host,
        expectedValue: record.expectedValue
      }))
    };

    const adapter = this.resolveAdapter(providerMode);
    const outcome = await adapter.provisionRecords(adapterInput);

    await Promise.all(
      outcome.records.map((result) =>
        prisma.sendingIdentityDnsRecord.update({
          where: { id: result.recordId },
          data: {
            status:
              result.status === "provisioned"
                ? SendingIdentityDnsRecordStatus.PROVISIONED
                : result.status === "failed"
                  ? SendingIdentityDnsRecordStatus.FAILED
                  : SendingIdentityDnsRecordStatus.MANUAL_REQUIRED,
            providerRecordId: result.providerRecordId,
            evidence: {
              providerMode,
              resultStatus: result.status,
              ...(result.evidence ?? {})
            }
          }
        })
      )
    );

    const sessionStatus =
      outcome.status === "completed"
        ? SendingIdentityDnsProvisioningStatus.COMPLETED
        : outcome.status === "partial"
          ? SendingIdentityDnsProvisioningStatus.PARTIAL
          : outcome.status === "failed"
            ? SendingIdentityDnsProvisioningStatus.FAILED
            : SendingIdentityDnsProvisioningStatus.MANUAL_REQUIRED;

    const sessionEvidence = {
      providerMode,
      adapter: adapter.constructor.name,
      manualInstructions: outcome.manualInstructions ?? [],
      records: outcome.records.map((entry) => ({
        recordId: entry.recordId,
        status: entry.status,
        providerRecordId: entry.providerRecordId ?? null,
        evidence: entry.evidence ?? null
      })),
      ...(outcome.evidence ?? {})
    };

    const updatedSession = await prisma.sendingIdentityDnsProvisioningSession.update({
      where: { id: session.id },
      data: {
        status: sessionStatus,
        finishedAt: new Date(),
        providerWorkflowId: outcome.providerWorkflowId,
        reasonCodes: outcome.reasonCodes ?? [],
        evidence: sessionEvidence as Prisma.InputJsonValue
      }
    });

    await this.writeDnsEvent(identity.id, "sending_identity.dns_provision_completed", context, {
      sendingIdentityId: identity.id,
      clientId: identity.clientId,
      providerMode,
      idempotencyKey,
      provisioningStatus: sessionStatus,
      sessionId: updatedSession.id,
      reasonCodes: updatedSession.reasonCodes,
      providerWorkflowId: updatedSession.providerWorkflowId,
      evidenceRefs: [updatedSession.id],
      source: "provision_api",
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
    });

    return {
      identityId: identity.id,
      providerMode,
      idempotencyKey,
      session: this.toProvisioningSessionRow(updatedSession),
      affectedRecordIds: records.map((record) => record.id),
      reasonCodes: updatedSession.reasonCodes,
      manualInstructions: outcome.manualInstructions ?? []
    };
  }

  async getProvisioningSession(identityId: string): Promise<SendingIdentityDnsProvisioningSessionResponse | null> {
    await this.assertIdentityExists(identityId);
    const session = await prisma.sendingIdentityDnsProvisioningSession.findFirst({
      where: { sendingIdentityId: identityId },
      orderBy: [{ createdAt: "desc" }]
    });
    return session ? this.toProvisioningSessionRow(session) : null;
  }

  private buildExpectedRecords(
    identity: Awaited<ReturnType<typeof prisma.sendingIdentity.findUniqueOrThrow>>
  ): DnsProvisioningRecordInput[] {
    return [
      {
        id: `${identity.id}:spf`,
        purpose: SendingIdentityDnsRecordPurpose.SPF,
        recordType: SendingIdentityDnsRecordType.TXT,
        host: identity.domainName,
        expectedValue: "v=spf1 include:sendgrid.net ~all"
      },
      {
        id: `${identity.id}:dkim`,
        purpose: SendingIdentityDnsRecordPurpose.DKIM,
        recordType: SendingIdentityDnsRecordType.CNAME,
        host: `s1._domainkey.${identity.domainName}`,
        expectedValue: "pending-provider-target.example.invalid"
      },
      {
        id: `${identity.id}:dmarc`,
        purpose: SendingIdentityDnsRecordPurpose.DMARC,
        recordType: SendingIdentityDnsRecordType.TXT,
        host: `_dmarc.${identity.domainName}`,
        expectedValue: `v=DMARC1; p=none; rua=mailto:postmaster@${identity.domainName}`
      },
      {
        id: `${identity.id}:return-path`,
        purpose: SendingIdentityDnsRecordPurpose.RETURN_PATH,
        recordType: SendingIdentityDnsRecordType.CNAME,
        host: `bounces.${identity.domainName}`,
        expectedValue: "u123.wl.sendgrid.net"
      }
    ];
  }

  private resolveProviderMode(providerRaw: string): SendingIdentityDnsProviderMode {
    const value = String(providerRaw || "").trim().toLowerCase();
    if (value.includes("cloudflare")) return SendingIdentityDnsProviderMode.CLOUDFLARE;
    if (value.includes("route53") || value.includes("aws")) return SendingIdentityDnsProviderMode.ROUTE53;
    return SendingIdentityDnsProviderMode.MANUAL;
  }

  private resolveAdapter(providerMode: SendingIdentityDnsProviderMode): DnsProviderAdapter {
    if (providerMode === SendingIdentityDnsProviderMode.CLOUDFLARE) return this.cloudflareAdapter;
    if (providerMode === SendingIdentityDnsProviderMode.ROUTE53) return this.route53Adapter;
    return this.manualAdapter;
  }

  private resolveIdempotencyKey(input: string | undefined, identityId: string): string {
    const value = String(input ?? "").trim();
    if (value) return value;
    return `dns-provision-${identityId}-${new Date().toISOString()}`;
  }

  private readManualInstructions(
    session: Awaited<ReturnType<typeof prisma.sendingIdentityDnsProvisioningSession.findFirstOrThrow>>
  ): ProvisionSendingIdentityDnsResponse["manualInstructions"] {
    const evidence = session.evidence as Record<string, unknown> | null;
    const instructions = evidence?.manualInstructions;
    if (!Array.isArray(instructions)) return [];
    return instructions
      .map((entry) => (typeof entry === "object" && entry ? (entry as Record<string, unknown>) : null))
      .filter((entry): entry is Record<string, unknown> => Boolean(entry))
      .map((entry) => ({
        recordId: String(entry.recordId ?? ""),
        recordType: String(entry.recordType ?? ""),
        host: String(entry.host ?? ""),
        expectedValue: String(entry.expectedValue ?? ""),
        guidance: String(entry.guidance ?? "")
      }))
      .filter((entry) => entry.recordId.length > 0);
  }

  private toProvisioningSessionRow(
    session: Awaited<ReturnType<typeof prisma.sendingIdentityDnsProvisioningSession.findFirstOrThrow>>
  ): SendingIdentityDnsProvisioningSessionResponse {
    return {
      id: session.id,
      sendingIdentityId: session.sendingIdentityId,
      providerMode: session.providerMode,
      idempotencyKey: session.idempotencyKey,
      status: session.status,
      startedAt: session.startedAt.toISOString(),
      finishedAt: session.finishedAt?.toISOString() ?? null,
      providerWorkflowId: session.providerWorkflowId,
      reasonCodes: session.reasonCodes,
      metadata: session.metadata,
      evidence: session.evidence,
      createdAt: session.createdAt.toISOString(),
      updatedAt: session.updatedAt.toISOString()
    };
  }

  private async assertIdentityExists(identityId: string) {
    const identity = await prisma.sendingIdentity.findUnique({ where: { id: identityId } });
    if (!identity) {
      throw new NotFoundException("Sending identity not found");
    }
    return identity;
  }

  private async writeDnsEvent(
    identityId: string,
    eventType: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "sending_identity_dns",
      entityId: identityId,
      eventType,
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });
  }
}

