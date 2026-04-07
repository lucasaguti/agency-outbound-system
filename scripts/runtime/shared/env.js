/* eslint-disable no-console */

const DEFAULT_API_BASE = process.env.API_BASE ?? "http://localhost:4000/api";

function readTarget() {
  const apiBase = process.env.API_BASE ?? DEFAULT_API_BASE;
  const environment = process.env.RUNTIME_EVIDENCE_ENV ?? "local";
  const commitSha = process.env.RUNTIME_EVIDENCE_COMMIT_SHA ?? process.env.GIT_COMMIT_SHA ?? "unknown";
  return {
    apiBase,
    environment,
    commitSha,
    liveApproval: String(process.env.RUNTIME_LIVE_TEST_APPROVED ?? "").toLowerCase() === "true"
  };
}

function isLocalLike(apiBase) {
  return /localhost|127\.0\.0\.1|0\.0\.0\.0/i.test(apiBase);
}

function assertSafeRuntimeTarget(options = {}) {
  const target = readTarget();
  const localLike = isLocalLike(target.apiBase);
  const requiresApproval = options.requireLiveApproval ?? true;

  if (!localLike && requiresApproval && !target.liveApproval) {
    throw new Error(
      [
        "Unsafe runtime validation target detected.",
        `API_BASE=${target.apiBase}`,
        "Set RUNTIME_LIVE_TEST_APPROVED=true only after explicit operator approval for live-like environments."
      ].join(" ")
    );
  }

  return {
    ...target,
    localLike
  };
}

module.exports = {
  DEFAULT_API_BASE,
  readTarget,
  isLocalLike,
  assertSafeRuntimeTarget
};

