import { randomUUID } from "node:crypto";
import { loadAppEnv } from "@repo/config";
import { assertCriticalEnv } from "@repo/config";
import { JOB_NAMES, QUEUE_NAMES } from "@repo/contracts";
import { EventSource, Prisma, prisma } from "@repo/db";
import { Queue } from "bullmq";
import cron from "node-cron";

type EnqueueWeeklyReportsJobData = {
  triggeredAt: string;
  correlationId: string;
};

type EnqueueSendingIdentityDnsVerificationJobData = {
  enqueuedAt: string;
  correlationId: string;
  source: "scheduler" | "manual";
};

const env = loadAppEnv();
assertCriticalEnv("scheduler", env);

function readCron(
  key:
    | "SCHEDULER_DUE_SEQUENCE_CRON"
    | "SCHEDULER_WEEKLY_REPORT_CRON"
    | "SCHEDULER_MAINTENANCE_CRON"
    | "SCHEDULER_DNS_VERIFICATION_CRON",
  fallback: string
) {
  const fromEnv = (env as Record<string, unknown>)[key];
  if (typeof fromEnv === "string" && fromEnv.trim().length > 0) {
    return fromEnv;
  }
  return fallback;
}

const dueSequenceCron = readCron("SCHEDULER_DUE_SEQUENCE_CRON", "*/5 * * * *");
const weeklyReportCron = readCron("SCHEDULER_WEEKLY_REPORT_CRON", "0 8 * * 1");
const maintenanceCron = readCron("SCHEDULER_MAINTENANCE_CRON", "0 */6 * * *");
const dnsVerificationCron = readCron("SCHEDULER_DNS_VERIFICATION_CRON", "*/2 * * * *");

function log(event: string, payload: Record<string, unknown> = {}) {
  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify({
      service: "scheduler",
      event,
      timestamp: new Date().toISOString(),
      ...payload
    })
  );
}

const connection = {
  url: env.REDIS_URL
};

function createQueue(name: string) {
  return new Queue(name, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 5_000
      },
      removeOnComplete: 100,
      removeOnFail: 200
    }
  });
}

const queues = {
  sendSequenceStep: createQueue(QUEUE_NAMES.SEND_SEQUENCE_STEP),
  generateWeeklyReport: createQueue(QUEUE_NAMES.GENERATE_WEEKLY_REPORT),
  cleanupCooldowns: createQueue(QUEUE_NAMES.CLEANUP_COOLDOWNS),
  recheckSendEligibility: createQueue(QUEUE_NAMES.RECHECK_SEND_ELIGIBILITY),
  sendingIdentityDnsVerification: createQueue(QUEUE_NAMES.SENDING_IDENTITY_DNS_VERIFICATION)
};

const tasks = [
  cron.schedule(dueSequenceCron, async () => {
    const correlationId = randomUUID();
    await queues.sendSequenceStep.add(JOB_NAMES.ENQUEUE_DUE_SEQUENCE_STEPS, {
      triggeredAt: new Date().toISOString(),
      correlationId
    });
    log("enqueue_due_sequence_steps", { correlationId });
  }),
  cron.schedule(weeklyReportCron, async () => {
    const correlationId = randomUUID();
    const payload: EnqueueWeeklyReportsJobData = {
      triggeredAt: new Date().toISOString(),
      correlationId
    };

    await queues.generateWeeklyReport.add(JOB_NAMES.ENQUEUE_WEEKLY_REPORTS, payload);
    log("enqueue_weekly_reports", { correlationId });
  }),
  cron.schedule(maintenanceCron, async () => {
    const correlationId = randomUUID();
    await queues.cleanupCooldowns.add(JOB_NAMES.REFRESH_CAMPAIGN_STATES, {
      triggeredAt: new Date().toISOString(),
      correlationId
    });

    await queues.recheckSendEligibility.add(JOB_NAMES.REACTIVATION_CHECKS, {
      triggeredAt: new Date().toISOString(),
      correlationId
    });

    log("enqueue_maintenance_jobs", { correlationId });
  }),
  cron.schedule(dnsVerificationCron, async () => {
    const correlationId = randomUUID();
    const payload: EnqueueSendingIdentityDnsVerificationJobData = {
      enqueuedAt: new Date().toISOString(),
      correlationId,
      source: "scheduler"
    };

    await queues.sendingIdentityDnsVerification.add(JOB_NAMES.ENQUEUE_SENDING_IDENTITY_DNS_VERIFICATION, payload);
    log("enqueue_dns_verification", { correlationId });
  })
];

const heartbeatIntervalMs = 60_000;

async function writeRuntimeHeartbeat(eventType: "runtime.online" | "runtime.heartbeat") {
  await prisma.eventLedgerEntry.create({
    data: {
      entityType: "runtime_service",
      entityId: "scheduler",
      eventType,
      eventSource: EventSource.SCHEDULED_JOB,
      normalizedPayload: {
        service: "scheduler",
        pid: process.pid,
        uptimeSeconds: Math.round(process.uptime())
      } as Prisma.InputJsonValue
    }
  });
}

const heartbeatTimer = setInterval(() => {
  void writeRuntimeHeartbeat("runtime.heartbeat").catch((error) => {
    log("runtime_heartbeat_failed", {
      error: error instanceof Error ? error.message : String(error)
    });
  });
}, heartbeatIntervalMs);
heartbeatTimer.unref();

async function shutdown() {
  log("shutdown_started");
  clearInterval(heartbeatTimer);
  for (const task of tasks) {
    task.stop();
  }
  await Promise.all(Object.values(queues).map((queue) => queue.close()));
  log("shutdown_complete");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

void writeRuntimeHeartbeat("runtime.online").catch((error) => {
  log("runtime_online_write_failed", {
    error: error instanceof Error ? error.message : String(error)
  });
});

log("cron_jobs_registered", {
  taskCount: tasks.length,
  schedules: {
    dueSequenceCron,
    weeklyReportCron,
    maintenanceCron,
    dnsVerificationCron
  }
});
