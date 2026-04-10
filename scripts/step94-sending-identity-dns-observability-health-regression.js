/* eslint-disable no-console */
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");

const API_BASE = process.env.STEP94_API_BASE_URL || process.env.API_BASE_URL || "http://localhost:4000";
const AUTH_TOKEN = process.env.STEP94_AUTH_TOKEN || process.env.API_AUTH_TOKEN || "";

async function api(path, init = {}) {
  const headers = {
    "content-type": "application/json",
    ...(AUTH_TOKEN ? { authorization: `Bearer ${AUTH_TOKEN}` } : {}),
    ...(init.headers || {})
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers
  });

  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText} for ${path}: ${text}`);
  }

  return json;
}

async function main() {
  const unique = Date.now();
  const identity = await api("/sending-identities", {
    method: "POST",
    body: JSON.stringify({
      clientId: process.env.STEP94_CLIENT_ID || "demo-client",
      domainType: "SENDING_SUBDOMAIN",
      domainName: `step94-${unique}.example.com`,
      fromName: "Step94 Validation",
      fromEmail: `step94-${unique}@example.com`,
      provider: "manual",
      status: "PROVISIONING"
    })
  });

  assert.ok(identity?.id, "identity id missing");
  const identityId = identity.id;

  const provision = await api(`/sending-identities/${encodeURIComponent(identityId)}/dns/provision`, {
    method: "POST",
    body: JSON.stringify({ idempotencyKey: `step94-provision-${randomUUID()}` })
  });
  assert.ok(provision, "provision response missing");

  const verify = await api(`/sending-identities/${encodeURIComponent(identityId)}/dns/verify`, {
    method: "POST",
    body: JSON.stringify({ idempotencyKey: `step94-verify-${randomUUID()}`, force: true })
  });
  assert.ok(verify?.status, "verify response missing status");

  const summary = await api(`/sending-identities/${encodeURIComponent(identityId)}/dns/summary`);
  assert.ok(summary?.aggregate, "dns summary aggregate missing");

  await api(`/sending-identities/${encodeURIComponent(identityId)}/activate`, {
    method: "POST"
  });

  const health = await api("/system/health");
  const reasonCodes = Array.isArray(health?.reasonCodes) ? health.reasonCodes : [];
  const sendingIdentityDns = health?.sendingIdentityDns || health?.operational?.sendingIdentityDns;
  assert.ok(sendingIdentityDns, "sendingIdentityDns health snapshot missing");
  assert.ok(Array.isArray(sendingIdentityDns.reasonCodes), "sendingIdentityDns reasonCodes missing");

  const timeline = await api(
    `/event-ledger/timeline?entityType=${encodeURIComponent("sending_identity_dns")}&entityId=${encodeURIComponent(identityId)}&limit=20`
  );
  assert.ok(Array.isArray(timeline), "timeline response is not an array");

  const eventTypes = timeline.map((entry) => entry?.eventType).filter(Boolean);
  const hasProvisionRequested = eventTypes.includes("sending_identity.dns_provision_requested");
  const hasProvisionCompleted = eventTypes.includes("sending_identity.dns_provision_completed");
  const hasVerifyStarted = eventTypes.includes("sending_identity.dns_verify_started");
  const hasVerifyTerminal =
    eventTypes.includes("sending_identity.dns_verified") || eventTypes.includes("sending_identity.dns_verify_failed");

  assert.ok(hasProvisionRequested, "missing sending_identity.dns_provision_requested event");
  assert.ok(hasProvisionCompleted, "missing sending_identity.dns_provision_completed event");
  assert.ok(hasVerifyStarted, "missing sending_identity.dns_verify_started event");
  assert.ok(hasVerifyTerminal, "missing verify terminal event");

  console.log("step94-sending-identity-dns-observability-health-regression:ok", {
    identityId,
    verificationStatus: verify.status,
    reasonCodes,
    sendingIdentityDnsReasonCodes: sendingIdentityDns.reasonCodes,
    eventTypes
  });
}

main().catch((error) => {
  console.error("step94-sending-identity-dns-observability-health-regression:failed", {
    message: error instanceof Error ? error.message : String(error)
  });
  process.exitCode = 1;
});

