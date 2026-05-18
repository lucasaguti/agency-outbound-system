import { loadAppEnv, assertCriticalEnv } from "@repo/config";

const env = loadAppEnv();
assertCriticalEnv("scheduler", env);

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

const heartbeatIntervalMs = 60_000;

const heartbeatTimer = setInterval(() => {
  log("runtime_heartbeat", {
    pid: process.pid,
    uptimeSeconds: Math.round(process.uptime())
  });
}, heartbeatIntervalMs);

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

  clearInterval(heartbeatTimer);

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
