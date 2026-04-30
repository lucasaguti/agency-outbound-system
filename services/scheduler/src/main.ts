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
heartbeatTimer.unref();

async function shutdown() {
  log("shutdown_started");
  clearInterval(heartbeatTimer);
  log("shutdown_complete");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

log("runtime_online", {
  pid: process.pid,
  mode: "v2-thin-shell"
});
