import dns from "node:dns/promises";
import { Injectable, NotFoundException } from "@nestjs/common";
import {
  Prisma,
  SendingIdentityDnsCheckRunStatus,
  SendingIdentityDnsProviderMode,
  SendingIdentityDnsRecordPurpose,
  SendingIdentityDnsRecordStatus,
  prisma
} from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { EventLedgerService } from "../event-ledger/event-ledger.service";

type VerifyOptions = {
  idempotencyKey?: string;
  correlationId?: string;
  source?: "manual" | "scheduled" | "worker";
  force?: boolean;
};

@Injectable()
export class SendingIdentityDnsVerificationService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async verifyRecords(identityId: string, options: VerifyOptions | undefined, context: TenantRequestContext) {
    const identity = await prisma.sendingIdentity.findUnique({ where: { id: identityId } });
    if (!identity) throw new NotFoundException("Sending identity not found");

    const idempotencyKey = String(options?.idempotencyKey ?? "").trim() || `dns-verify-${identity.id}-${Date.now()}`;
    const correlationId = String(options?.correlationId ?? "").trim() || `dns-verify-${identity.id}`;
    const source = options?.source ?? "manual";
    const force = Boolean(options?.force);
    const now = new Date();

    const existing = await prisma.sendingIdentityDnsCheckRun.findFirst({
      where: { sendingIdentityId: identity.id, runKey: idempotencyKey },
      orderBy: [{ createdAt: "desc" }]
    });
    if (existing) {
      return {
        identityId: identity.id,
        checkRunId: existing.id,
        idempotencyKey,
        status: existing.status,
        reasonCodes: Array.from(new Set([...(existing.reasonCodes ?? []), "dns_verification_idempotent_replay"]))
      };
    }

    const records = await prisma.sendingIdentityDnsRecord.findMany({
      where: { sendingIdentityId: identity.id },
      orderBy: [{ purpose: "asc" }, { host: "asc" }]
    });

    const startedAt = new Date();
    const run = await prisma.sendingIdentityDnsCheckRun.create({
      data: {
        sendingIdentityId: identity.id,
        runKey: idempotencyKey,
        status: SendingIdentityDnsCheckRunStatus.RUNNING,
        startedAt,
        initiatedBy: source,
        reasonCodes: [],
        resolverOutput: {
          source,
          correlationId,
          force,
          recordCount: records.length
        }
      }
    });

    const providerMode = this.resolveProviderMode(identity.provider);
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "sending_identity_dns",
      entityId: identity.id,
      eventType: "sending_identity.dns_verify_started",
      eventSource: source === "manual" ? "OPERATOR_ACTION" : "SYSTEM_RULE",
      normalizedPayload: {
        context,
        payload: {
          sendingIdentityId: identity.id,
          clientId: identity.clientId,
          providerMode,
          checkRunId: run.id,
          idempotencyKey,
          correlationId,
          reasonCodes: [],
          evidenceRefs: [run.id],
          source,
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

    const outputs: Array<Record<string, unknown>> = [];
    const reasonCodes = new Set<string>();
    let verifiedCount = 0;
    let failedCount = 0;
    let unavailableCount = 0;

    for (const record of records) {
      const ttlSeconds = record.ttlSeconds ?? 300;
      const elapsedMs = record.lastCheckedAt ? now.getTime() - record.lastCheckedAt.getTime() : Number.POSITIVE_INFINITY;

      if (!force && Number.isFinite(elapsedMs) && elapsedMs < ttlSeconds * 1000) {
        reasonCodes.add("ttl_not_elapsed");
        outputs.push({
          recordId: record.id,
          host: record.host,
          status: record.status,
          reasonCodes: ["ttl_not_elapsed"],
          ttlSeconds,
          skipped: true
        });
        continue;
      }

      const result = await this.resolveAndCompare(record.recordType, record.host, record.expectedValue);
      const recordReasonCodes = Array.from(new Set(result.reasonCodes));
      if (record.purpose === SendingIdentityDnsRecordPurpose.DMARC && recordReasonCodes.includes("value_mismatch")) {
        recordReasonCodes.push("dmarc_template_mismatch_configured_policy");
      }
      const status =
        result.status === "verified"
          ? SendingIdentityDnsRecordStatus.VERIFIED
          : result.status === "missing"
            ? SendingIdentityDnsRecordStatus.FAILED
            : result.status === "mismatch"
              ? SendingIdentityDnsRecordStatus.FAILED
              : SendingIdentityDnsRecordStatus.UNAVAILABLE;

      if (status === SendingIdentityDnsRecordStatus.VERIFIED) verifiedCount += 1;
      if (status === SendingIdentityDnsRecordStatus.FAILED) failedCount += 1;
      if (status === SendingIdentityDnsRecordStatus.UNAVAILABLE) unavailableCount += 1;

      for (const code of recordReasonCodes) reasonCodes.add(code);

      const staleReason =
        record.lastCheckedAt && now.getTime() - record.lastCheckedAt.getTime() > 24 * 60 * 60 * 1000
          ? "provider_evidence_stale"
          : null;
      if (staleReason) {
        reasonCodes.add(staleReason);
      }

      await prisma.sendingIdentityDnsRecord.update({
        where: { id: record.id },
        data: {
          status,
          lastCheckedAt: now,
          ttlSeconds: result.ttlSeconds ?? record.ttlSeconds,
          evidence: {
            verification: {
              checkedAt: now.toISOString(),
              reasonCodes: staleReason ? [...recordReasonCodes, staleReason] : recordReasonCodes,
              observedValues: result.observedValues,
              expectedValue: record.expectedValue,
              correlationId,
              source
            }
          }
        }
      });

      outputs.push({
        recordId: record.id,
        host: record.host,
        status,
        reasonCodes: staleReason ? [...recordReasonCodes, staleReason] : recordReasonCodes,
        observedValues: result.observedValues,
        ttlSeconds: result.ttlSeconds ?? record.ttlSeconds
      });
    }

    const finalStatus =
      records.length > 0 && verifiedCount === records.length
        ? SendingIdentityDnsCheckRunStatus.SUCCEEDED
        : unavailableCount > 0
          ? SendingIdentityDnsCheckRunStatus.PARTIAL
          : failedCount > 0
            ? SendingIdentityDnsCheckRunStatus.FAILED
            : SendingIdentityDnsCheckRunStatus.PARTIAL;

    const finishedAt = new Date();
    const updatedRun = await prisma.sendingIdentityDnsCheckRun.update({
      where: { id: run.id },
      data: {
        finishedAt,
        status: finalStatus,
        reasonCodes: Array.from(reasonCodes),
        resolverOutput: {
          correlationId,
          source,
          force,
          startedAt: startedAt.toISOString(),
          finishedAt: finishedAt.toISOString(),
          outputs
        } as Prisma.InputJsonValue
      }
    });

    await this.updateCoarseStatuses(identity.id);

    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "sending_identity_dns",
      entityId: identity.id,
      eventType:
        updatedRun.status === SendingIdentityDnsCheckRunStatus.SUCCEEDED
          ? "sending_identity.dns_verified"
          : "sending_identity.dns_verify_failed",
      eventSource: source === "manual" ? "OPERATOR_ACTION" : "SYSTEM_RULE",
      normalizedPayload: {
        context,
        payload: {
          sendingIdentityId: identity.id,
          clientId: identity.clientId,
          providerMode,
          checkRunId: updatedRun.id,
          status: updatedRun.status,
          idempotencyKey,
          correlationId,
          reasonCodes: updatedRun.reasonCodes,
          evidenceRefs: [updatedRun.id],
          source,
          actor: {
            principalId: context.principalId ?? null,
            principalType: context.principalType ?? null,
            role: context.role ?? null,
            requestedFromSurface: context.requestedFromSurface ?? "unknown"
          },
          affectedRecords: outputs.map((entry) => ({
            recordId: entry.recordId,
            host: entry.host,
            status: entry.status,
            reasonCodes: entry.reasonCodes
          }))
        }
      }
    });

    return {
      identityId: identity.id,
      checkRunId: updatedRun.id,
      idempotencyKey,
      status: updatedRun.status,
      reasonCodes: updatedRun.reasonCodes
    };
  }

  private async updateCoarseStatuses(identityId: string) {
    const records = await prisma.sendingIdentityDnsRecord.findMany({ where: { sendingIdentityId: identityId } });
    const byPurpose = (purpose: SendingIdentityDnsRecordPurpose) =>
      records.filter((record) => record.purpose === purpose && record.status === SendingIdentityDnsRecordStatus.VERIFIED).length > 0;

    await prisma.sendingIdentity.update({
      where: { id: identityId },
      data: {
        spfStatus: byPurpose(SendingIdentityDnsRecordPurpose.SPF),
        dkimStatus: byPurpose(SendingIdentityDnsRecordPurpose.DKIM),
        dmarcStatus: byPurpose(SendingIdentityDnsRecordPurpose.DMARC)
      }
    });
  }

  private async resolveAndCompare(recordType: string, host: string, expectedValue: string): Promise<{
    status: "verified" | "missing" | "mismatch" | "unavailable";
    reasonCodes: string[];
    observedValues: string[];
    ttlSeconds: number | null;
  }> {
    try {
      let observedValues: string[] = [];
      if (recordType === "TXT") {
        const entries = await dns.resolveTxt(host);
        observedValues = entries.map((parts) => parts.join("").trim());
      } else if (recordType === "CNAME") {
        observedValues = (await dns.resolveCname(host)).map((value) => value.replace(/\.$/, "").trim());
      } else if (recordType === "MX") {
        const entries = await dns.resolveMx(host);
        observedValues = entries.map((entry) => `${entry.priority} ${entry.exchange.replace(/\.$/, "")}`.trim());
      } else if (recordType === "A") {
        observedValues = await dns.resolve4(host);
      } else if (recordType === "AAAA") {
        observedValues = await dns.resolve6(host);
      }

      if (observedValues.length === 0) {
        return { status: "missing", reasonCodes: ["record_missing"], observedValues, ttlSeconds: null };
      }

      const expected = expectedValue.toLowerCase().replace(/\s+/g, " ").trim();
      const hasMatch = observedValues.some((value) => value.toLowerCase().replace(/\s+/g, " ").trim().includes(expected));
      if (hasMatch) {
        return { status: "verified", reasonCodes: [], observedValues, ttlSeconds: null };
      }

      return { status: "mismatch", reasonCodes: ["value_mismatch"], observedValues, ttlSeconds: null };
    } catch {
      return {
        status: "unavailable",
        reasonCodes: ["resolver_unavailable"],
        observedValues: [],
        ttlSeconds: null
      };
    }
  }

  private resolveProviderMode(providerRaw: string): SendingIdentityDnsProviderMode {
    const value = String(providerRaw || "").trim().toLowerCase();
    if (value.includes("cloudflare")) return SendingIdentityDnsProviderMode.CLOUDFLARE;
    if (value.includes("route53") || value.includes("aws")) return SendingIdentityDnsProviderMode.ROUTE53;
    return SendingIdentityDnsProviderMode.MANUAL;
  }
}

