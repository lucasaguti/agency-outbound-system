/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

function read(file) {
  return fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
}

function ensureExists(file) {
  if (!fs.existsSync(path.resolve(process.cwd(), file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const text = read(file);
  if (!text.includes(needle)) {
    throw new Error(`Expected ${label} in ${file}`);
  }
}

function main() {
  const workspaceScreen = "apps/web-console/src/features/admin/campaign-launch/campaign-launch-workspace-screen.tsx";
  const packageJson = "package.json";

  [workspaceScreen, packageJson].forEach(ensureExists);

  ensureContains(workspaceScreen, "leadSelectedLane", "lane-aware selected lane input consumption");
  ensureContains(workspaceScreen, "leadCanonicalTreatment", "lane-aware canonical treatment consumption");
  ensureContains(
    workspaceScreen,
    "candidateSelectedWithSecondaryCanonicalDiagnostics",
    "candidate-selected secondary canonical diagnostics control"
  );
  ensureContains(workspaceScreen, "leadChecksCandidateFirst", "candidate-first lead evidence sorting");
  ensureContains(workspaceScreen, "leadCandidateFailingChecks", "candidate-primary failing reason selection");
  ensureContains(
    workspaceScreen,
    "Fix candidate lead evidence blockers",
    "candidate-lane next action guidance"
  );
  ensureContains(
    workspaceScreen,
    "Neither canonical nor candidate lane currently satisfies required lead readiness.",
    "dual-lane failure combined guidance"
  );
  ensureContains(
    workspaceScreen,
    "Secondary canonical diagnostics (auditability)",
    "secondary canonical diagnostics evidence section"
  );

  ensureContains(
    packageJson,
    "step189:lane-aware-required-lead-card-reason-next-action-and-evidence-rendering",
    "step189 script wiring"
  );
  ensureContains(
    packageJson,
    "verify:step189-lane-aware-required-lead-card-reason-next-action-and-evidence-rendering",
    "verify step189 script wiring"
  );

  console.log("verify-step-189-lane-aware-required-lead-card-reason-next-action-and-evidence-rendering:ok", {
    verified: [workspaceScreen, packageJson]
  });
}

main();

