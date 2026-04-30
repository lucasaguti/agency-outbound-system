/* eslint-disable no-console */

function readObjectStorageDependency(health) {
  return health?.dependencies?.objectStorage ?? null;
}

function readReasonCodes(health) {
  return Array.isArray(health?.reasonCodes) ? health.reasonCodes.map((code) => String(code)) : [];
}

function assertObjectStorageHealthy(health, options = {}) {
  const dependency = readObjectStorageDependency(health);
  if (!dependency || typeof dependency !== "object") {
    throw new Error("objectStorage dependency section missing from health payload");
  }

  if (!dependency.ok) {
    throw new Error(`objectStorage dependency not healthy (${String(dependency.details ?? "unknown")})`);
  }

  const reasonCodes = readReasonCodes(health);
  if (options.forbidReasonCode !== false && reasonCodes.includes("object_storage_unreachable")) {
    throw new Error("object_storage_unreachable reason code present during storage smoke validation");
  }

  return {
    objectStorage: {
      ok: Boolean(dependency.ok),
      observedAt: dependency.observedAt ?? null,
      details: dependency.details ?? null
    },
    reasonCodes
  };
}

module.exports = {
  readObjectStorageDependency,
  readReasonCodes,
  assertObjectStorageHealthy
};

