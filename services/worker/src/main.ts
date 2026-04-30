import { loadAppEnv, assertCriticalEnv } from "@repo/config";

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
heartbeat.unref();

function shutdown() {
  log("shutdown_started");
  clearInterval(heartbeat);
  log("shutdown_complete");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

log("runtime_online", {
  pid: process.pid,
  mode: "v2-thin-shell"
});

