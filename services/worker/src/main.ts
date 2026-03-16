import { loadAppEnv } from "@repo/config";
import { QUEUE_NAMES } from "@repo/contracts";
import { Worker } from "bullmq";
import IORedis from "ioredis";

const env = loadAppEnv();

const connection = new IORedis(env.REDIS_URL, {
  maxRetriesPerRequest: null
});

const workers = Object.values(QUEUE_NAMES).map(
  (queueName) =>
    new Worker(
      queueName,
      async (job) => {
        // Base infrastructure placeholder:
        // feature-specific processors get added later per module.
        // eslint-disable-next-line no-console
        console.log(`[worker] queue=${queueName} job=${job.name} id=${job.id}`, job.data);
      },
      { connection }
    )
);

async function shutdown() {
  await Promise.all(workers.map((worker) => worker.close()));
  await connection.quit();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// eslint-disable-next-line no-console
console.log(`[worker] online with ${workers.length} workers`);