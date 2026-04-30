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

function ensureNotContains(file, needle, label) {
  const content = read(file);
  if (content.includes(needle)) {
    fail(`${label} should not be present in ${file}: found '${needle}'`);
  }
}

function main() {
  const inventoryFile = "plans/step67-placeholder-endpoint-inventory.md";
  ensureExists(inventoryFile);
  ensureContains(inventoryFile, "strict removal", "Placeholder strict-removal policy");

  const hardenedControllers = [
    "services/api/src/modules/sequence-enrollments/sequence-enrollments.controller.ts",
    "services/api/src/modules/reply-sla/reply-sla.controller.ts",
    "services/api/src/modules/event-ledger/event-ledger.controller.ts",
    "services/api/src/modules/campaign-economics/campaign-economics.controller.ts",
    "services/api/src/modules/replies/replies.controller.ts"
  ];

  for (const file of hardenedControllers) {
    ensureExists(file);
    ensureNotContains(file, "placeholder", "Placeholder route surface");
  }

  const cleanedServices = [
    "services/api/src/modules/sequence-enrollments/sequence-enrollments.service.ts",
    "services/api/src/modules/reply-sla/reply-sla.service.ts",
    "services/api/src/modules/event-ledger/event-ledger.service.ts",
    "services/api/src/modules/campaign-economics/campaign-economics.service.ts",
    "services/api/src/modules/replies/replies.service.ts"
  ];

  for (const file of cleanedServices) {
    ensureExists(file);
    ensureNotContains(file, "getPlaceholder(", "Placeholder service method");
    ensureNotContains(file, "writePlaceholder(", "Placeholder write service method");
  }

  const uiRoots = [
    "apps/web-console/src/features",
    "apps/web-console/src/app"
  ];

  for (const root of uiRoots) {
    const full = path.join(ROOT, root);
    if (!fs.existsSync(full)) continue;
    const stack = [full];
    while (stack.length) {
      const current = stack.pop();
      const stat = fs.statSync(current);
      if (stat.isDirectory()) {
        for (const child of fs.readdirSync(current)) {
          stack.push(path.join(current, child));
        }
      } else if (/\.(ts|tsx)$/.test(current)) {
        const content = fs.readFileSync(current, "utf8");
        if (content.includes("/placeholder") || content.includes("placeholder-write")) {
          fail(`UI placeholder dependency found in ${path.relative(ROOT, current)}`);
        }
      }
    }
  }

  console.log("verify-step-67-placeholder-hardening:ok", {
    inventory: inventoryFile,
    hardenedControllers: hardenedControllers.length,
    cleanedServices: cleanedServices.length,
    verified: [
      "inventory_exists",
      "placeholder_routes_removed",
      "placeholder_service_methods_removed",
      "ui_no_placeholder_dependency"
    ]
  });
}

main();

