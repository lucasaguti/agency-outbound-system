import { loadAppEnv } from "@repo/config";
import { JOB_NAMES, QUEUE_NAMES } from "@repo/contracts";
import { Queue } from "bullmq";
import IORedis from "ioredis";
import cron from "node-cron";

const env = loadAppEnv();

const connection = new IORedis(env.REDIS_URL, {
  maxRetriesPerRequest: null
});

const queues = {
  sendSequenceStep: new Queue(QUEUE_NAMES.SEND_SEQUENCE_STEP, { connection }),
  generateWeeklyReport: new Queue(QUEUE_NAMES.GENERATE_WEEKLY_REPORT, { connection }),
  cleanupCooldowns: new Queue(QUEUE_NAMES.CLEANUP_COOLDOWNS, { connection }),
  recheckSendEligibility: new Queue(QUEUE_NAMES.RECHECK_SEND_ELIGIBILITY, { connection })
};

cron.schedule("*/5 * * * *", async () => {
  await queues.sendSequenceStep.add(JOB_NAMES.ENQUEUE_DAILY_SENDS, {
    triggeredAt: new Date().toISOString()
  });
});

cron.schedule("0 8 * * 1", async () => {
  await queues.generateWeeklyReport.add(JOB_NAMES.ENQUEUE_WEEKLY_REPORTS, {
    triggeredAt: new Date().toISOString()
  });
});

cron.schedule("0 */6 * * *", async () => {
  await queues.cleanupCooldowns.add(JOB_NAMES.REFRESH_CAMPAIGN_STATES, {
    triggeredAt: new Date().toISOString()
  });

  await queues.recheckSendEligibility.add(JOB_NAMES.REACTIVATION_CHECKS, {
    triggeredAt: new Date().toISOString()
  });
});

async function shutdown() {
  await Promise.all(Object.values(queues).map((queue) => queue.close()));
  await connection.quit();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// eslint-disable-next-line no-console
console.log("[scheduler] cron jobs registered");