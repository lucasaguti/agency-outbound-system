/* eslint-disable no-console */

const fs = require("node:fs");
const path = require("node:path");

const ROOT = process.cwd();

function fail(message) {
  throw new Error(message);
}

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), "utf8");
}

function ensureExists(file) {
  if (!fs.existsSync(path.join(ROOT, file))) {
    fail(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const content = read(file);
  if (!content.includes(needle)) {
    fail(`${label} missing in ${file}: expected '${needle}'`);
  }
}

function main() {
  const requiredFiles = [
    "plans/step63-consistency-checklist.md",
    "plans/step63-rollout-plan.md",
    "plans/step63-qa-matrix.md",
    "apps/web-console/src/components/status/status-presentation.ts",
    "apps/web-console/src/components/data-ops/status-badge.tsx",
    "apps/web-console/src/components/observability/health-status-badge.tsx",
    "apps/web-console/src/components/auth/surface-guard.tsx",
    "apps/web-console/src/lib/auth/route-access.ts",
    "apps/web-console/src/features/navigation/RecentItemsMenu.tsx",
    "apps/web-console/src/features/navigation/PinnedItemsMenu.tsx",
    "apps/web-console/src/app/(protected)/client/page.tsx"
  ];

  for (const file of requiredFiles) {
    ensureExists(file);
  }

  ensureContains(
    "apps/web-console/src/components/data-ops/status-badge.tsx",
    "getStatusPresentation",
    "StatusBadge centralized status semantics"
  );
  ensureContains(
    "apps/web-console/src/components/observability/health-status-badge.tsx",
    "category: \"health\"",
    "HealthStatusBadge health category semantics"
  );
  ensureContains(
    "apps/web-console/src/components/auth/surface-guard.tsx",
    "Requested surface",
    "SurfaceGuard requested surface denied clarity"
  );
  ensureContains(
    "apps/web-console/src/lib/auth/route-access.ts",
    "canAccessPathname",
    "Route-level access helper"
  );
  ensureContains(
    "apps/web-console/src/features/navigation/RecentItemsMenu.tsx",
    "canAccessPathname(session, item.href)",
    "Recent items ghost-navigation filtering"
  );
  ensureContains(
    "apps/web-console/src/features/navigation/PinnedItemsMenu.tsx",
    "canAccessPathname(session, item.href)",
    "Pinned items ghost-navigation filtering"
  );
  ensureContains(
    "apps/web-console/src/app/(protected)/client/page.tsx",
    "Client Transparency Portal",
    "Client home header sequence normalization"
  );

  console.log("step63-ui-ux-consistency-rbac-experience-and-verification-rollout:ok", {
    requiredFiles: requiredFiles.length,
    verified: [
      "consistency_checklist_and_rollout_artifacts",
      "centralized_status_semantics",
      "rbac_denied_experience_clarity",
      "ghost_navigation_filtering",
      "high_value_sequence_normalization"
    ]
  });
}

main();

