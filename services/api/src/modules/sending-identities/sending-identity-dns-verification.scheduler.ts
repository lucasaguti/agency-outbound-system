import { Injectable } from "@nestjs/common";
import { JOB_NAMES, QUEUE_NAMES } from "@repo/contracts";
import { SendingIdentityDnsCheckRunStatus, SendingIdentityDnsRecordStatus, prisma } from "@repo/db";
import { Queue } from "bullmq";
import { loadAppEnv } from "@repo/config";

const env = loadAppEnv();

const verificationQueue = new Queue(QUEUE_NAMES.SENDING_IDENTITY_DNS_VERIFICATION, {
  connection: {
    url: env.REDIS_URL
  },
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 10_000
    },
    removeOnComplete: 200,
    removeOnFail: 500
  }
});

@Injectable()
export class SendingIdentityDnsVerificationScheduler {
  async enqueueNeededVerifications(input: { correlationId: string; maxIdentities?: number }) {
    const maxIdentities = Math.max(1, Math.min(200, input.maxIdentities ?? 50));

    const rows = await prisma.sendingIdentity.findMany({
      where: {
        dnsRecords: {
          some: {
            status: {
              in: [
                SendingIdentityDnsRecordStatus.PENDING,
                SendingIdentityDnsRecordStatus.PROVISIONED,
                SendingIdentityDnsRecordStatus.FAILED,
                SendingIdentityDnsRecordStatus.STALE,
                SendingIdentityDnsRecordStatus.UNAVAILABLE
              ]
            }
          }
        }
      },
      select: { id: true },
      take: maxIdentities,
      orderBy: [{ updatedAt: "desc" }]
    });

    let enqueued = 0;
    for (const row of rows) {
      const latest = await prisma.sendingIdentityDnsCheckRun.findFirst({
        where: { sendingIdentityId: row.id },
        orderBy: [{ startedAt: "desc" }]
      });

      if (latest && latest.status === SendingIdentityDnsCheckRunStatus.SUCCEEDED) {
        continue;
      }

      const lastCheckedAt = await prisma.sendingIdentityDnsRecord.findFirst({
        where: { sendingIdentityId: row.id },
        orderBy: [{ lastCheckedAt: "desc" }],
        select: { lastCheckedAt: true }
      });

      const nowMs = Date.now();
      const elapsedMs = lastCheckedAt?.lastCheckedAt ? nowMs - lastCheckedAt.lastCheckedAt.getTime() : Number.POSITIVE_INFINITY;
      const staleWindowMs = 5 * 60 * 1000;
      if (elapsedMs < staleWindowMs) {
        continue;
      }

      const unchangedFailures = latest?.reasonCodes?.includes("value_mismatch") || latest?.reasonCodes?.includes("record_missing");
      const unchangedBackoffMs = unchangedFailures ? 30 * 60 * 1000 : 0;
      if (elapsedMs < unchangedBackoffMs) {
        continue;
      }

      await verificationQueue.add(JOB_NAMES.PROCESS_SENDING_IDENTITY_DNS_VERIFICATION, {
        identityId: row.id,
        source: "scheduler",
        enqueuedAt: new Date().toISOString(),
        correlationId: `${input.correlationId}:${row.id}`,
        idempotencyKey: `dns-verify-scheduler-${row.id}-${Math.floor(nowMs / 60000)}`
      });
      enqueued += 1;
    }

    return { enqueued, scanned: rows.length };
  }
}

