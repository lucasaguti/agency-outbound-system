import { loadAppEnv, assertCriticalEnv } from "@repo/config";
import { JOB_NAMES, QUEUE_NAMES } from "@repo/contracts";
import { Worker, type Job } from "bullmq";

const env = loadAppEnv();
assertCriticalEnv("worker", env);

function log(event: string, payload: Record<string, unknown> = {}) {
  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify({
      service: "worker",
      event,
      timestamp: new Date().toISOString(),
      ...payload
    })
  );
}

const heartbeat = setInterval(() => {
  log("runtime_heartbeat", {
    pid: process.pid,
    uptimeSeconds: Math.round(process.uptime())
  });
}, 60_000);

const worker = new Worker(
  QUEUE_NAMES.GENERATE_WEEKLY_REPORT,
  async (job: Job) => {
    log("job_received", {
      queue: QUEUE_NAMES.GENERATE_WEEKLY_REPORT,
      jobId: job.id,
      name: job.name,
      attemptsMade: job.attemptsMade
    });

    if (job.name !== JOB_NAMES.PROCESS_WEEKLY_REPORT_GENERATION) {
      log("job_ignored_unknown_name", {
        queue: QUEUE_NAMES.GENERATE_WEEKLY_REPORT,
        jobId: job.id,
        name: job.name
      });
      return;
    }

    log("job_processed_noop", {
      queue: QUEUE_NAMES.GENERATE_WEEKLY_REPORT,
      jobId: job.id,
      name: job.name
    });
  },
  {
    connection: {
      url: env.REDIS_URL,
      maxRetriesPerRequest: null,
      enableReadyCheck: true
    },
    concurrency: env.WEEKLY_REPORT_WORKER_CONCURRENCY
  }
);

worker.on("ready", () => {
  log("queue_worker_ready", {
    queue: QUEUE_NAMES.GENERATE_WEEKLY_REPORT,
    concurrency: env.WEEKLY_REPORT_WORKER_CONCURRENCY
  });
});

worker.on("active", (job) => {
  log("job_active", {
    queue: QUEUE_NAMES.GENERATE_WEEKLY_REPORT,
    jobId: job.id,
    name: job.name
  });
});

worker.on("completed", (job) => {
  log("job_completed", {
    queue: QUEUE_NAMES.GENERATE_WEEKLY_REPORT,
    jobId: job.id,
    name: job.name
  });
});

worker.on("failed", (job, error) => {
  log("job_failed", {
    queue: QUEUE_NAMES.GENERATE_WEEKLY_REPORT,
    jobId: job?.id ?? null,
    name: job?.name ?? null,
    error: error.message,
    stack: error.stack ?? null
  });
});

worker.on("error", (error) => {
  log("queue_worker_error", {
    queue: QUEUE_NAMES.GENERATE_WEEKLY_REPORT,
    error: error.message,
    stack: error.stack ?? null
  });
});

let shuttingDown = false;

async function shutdown(signal: string) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  log("shutdown_started");

  log("shutdown_signal_received", {
    signal
  });

  clearInterval(heartbeat);

  try {
    await worker.close();
    log("queue_worker_closed", {
      queue: QUEUE_NAMES.GENERATE_WEEKLY_REPORT
    });
  } catch (error) {
    const err = error as Error;
    log("queue_worker_close_failed", {
      error: err.message,
      stack: err.stack ?? null
    });
  }

  log("shutdown_complete", {
    signal
  });
  process.exit(0);
}

process.on("uncaughtException", (error) => {
  log("fatal_uncaught_exception", {
    error: error.message,
    stack: error.stack ?? null
  });
  process.exit(1);
});

process.on("unhandledRejection", (reason) => {
  const asError = reason instanceof Error ? reason : new Error(String(reason));
  log("fatal_unhandled_rejection", {
    error: asError.message,
    stack: asError.stack ?? null
  });
  process.exit(1);
});

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

log("runtime_online", {
  pid: process.pid,
  mode: "v2-thin-shell"
});

