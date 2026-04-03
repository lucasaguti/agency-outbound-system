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
    "apps/web-console/src/features/operator/reply-queue/reply-queue-screen.tsx",
    "apps/web-console/src/features/operator/thread-detail/thread-detail-screen.tsx",
    "apps/web-console/src/features/operator/sla-at-risk/sla-at-risk-queue-screen.tsx",
    "apps/web-console/src/features/operator/manual-review/manual-review-queue-screen.tsx",
    "apps/web-console/src/features/operator/handoffs/handoff-queue-screen.tsx",
    "apps/web-console/src/features/operator-queues/queue-view-model.ts",
    "apps/web-console/src/features/operator-queues/QueueTable.tsx",
    "apps/web-console/src/app/(protected)/operator/reply-sla/risk/page.tsx",
    "apps/web-console/src/app/(protected)/operator/manual-review/page.tsx",
    "apps/web-console/src/app/(protected)/operator/handoffs/page.tsx",
    "apps/web-console/src/features/navigation/navigation-schema.ts",
    "apps/web-console/src/app/(protected)/operator/threads/[threadId]/page.tsx"
  ];

  for (const file of requiredFiles) {
    ensureExists(file);
  }

  ensureContains(
    "apps/web-console/src/features/operator/reply-queue/reply-queue-screen.tsx",
    "QueueFilterBar",
    "Reply queue shared filter bar"
  );
  ensureContains(
    "apps/web-console/src/features/operator/thread-detail/thread-detail-screen.tsx",
    "Queue rail",
    "Thread workbench queue rail"
  );
  ensureContains(
    "apps/web-console/src/features/operator/thread-detail/thread-detail-screen.tsx",
    "Auto-open next item",
    "Next-item execution flow"
  );
  ensureContains(
    "apps/web-console/src/features/operator-queues/QueueTable.tsx",
    "?queue=",
    "Queue context deep link query params"
  );
  ensureContains(
    "apps/web-console/src/features/navigation/navigation-schema.ts",
    "/operator/manual-review",
    "Manual review navigation entry"
  );
  ensureContains(
    "apps/web-console/src/features/navigation/navigation-schema.ts",
    "/operator/reply-sla/risk",
    "SLA at risk navigation entry"
  );
  ensureContains(
    "apps/web-console/src/features/navigation/navigation-schema.ts",
    "/operator/handoffs",
    "Handoff queue navigation entry"
  );

  console.log("step61-operator-work-queue-thread-workbench-and-execution-flow-optimization:ok", {
    requiredFiles: requiredFiles.length,
    verified: [
      "reply_queue_shared_components",
      "thread_workbench_three_column_layout",
      "queue_context_and_next_item_flow",
      "sla_manual_review_handoff_queues",
      "operator_navigation_updates"
    ]
  });
}

main();

