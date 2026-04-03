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
    "apps/web-console/src/components/shell/console-shell.tsx",
    "apps/web-console/src/features/navigation/navigation-schema.ts",
    "apps/web-console/src/features/navigation/SurfaceSwitcher.tsx",
    "apps/web-console/src/features/navigation/GlobalObjectSearch.tsx",
    "apps/web-console/src/features/navigation/recent-items-store.ts",
    "apps/web-console/src/features/navigation/RecentItemsMenu.tsx",
    "apps/web-console/src/features/navigation/PinnedItemsMenu.tsx",
    "apps/web-console/src/components/layout/PageBreadcrumbs.tsx",
    "apps/web-console/src/components/layout/PageHeader.tsx"
  ];

  for (const file of requiredFiles) {
    ensureExists(file);
  }

  ensureContains(
    "apps/web-console/src/components/shell/console-shell.tsx",
    "GlobalObjectSearch",
    "Top bar search trigger integration"
  );
  ensureContains(
    "apps/web-console/src/components/shell/console-shell.tsx",
    "RecentItemsMenu",
    "Top bar recent items integration"
  );
  ensureContains(
    "apps/web-console/src/components/shell/console-shell.tsx",
    "SurfaceSwitcher",
    "Surface switcher integration"
  );
  ensureContains(
    "apps/web-console/src/components/shell/console-shell.tsx",
    "PageBreadcrumbs",
    "Breadcrumb rendering integration"
  );
  ensureContains(
    "apps/web-console/src/components/shell/console-shell.tsx",
    "PageHeader",
    "Page header rendering integration"
  );

  ensureContains(
    "apps/web-console/src/features/navigation/navigation-schema.ts",
    "export const NAV_ITEMS",
    "Shared navigation metadata"
  );
  ensureContains(
    "apps/web-console/src/features/navigation/recent-items-store.ts",
    "trackRecentItem",
    "Recent item tracking"
  );
  ensureContains(
    "apps/web-console/src/features/navigation/GlobalObjectSearch.tsx",
    "Ctrl/Cmd+K",
    "Command-jump shortcut"
  );

  console.log("step58-shared-app-shell-navigation-and-role-workflow-information-architecture:ok", {
    requiredFiles: requiredFiles.length,
    verified: ["shared_shell", "navigation_schema", "surface_switcher", "search_recent_pinned", "breadcrumbs_page_header"]
  });
}

main();

