/* eslint-disable no-console */
const fs = require("node:fs");
const path = require("node:path");

function ensureExists(file) {
  if (!fs.existsSync(path.resolve(process.cwd(), file))) {
    throw new Error(`Missing required file: ${file}`);
  }
}

function ensureContains(file, needle, label) {
  const text = fs.readFileSync(path.resolve(process.cwd(), file), "utf8");
  if (!text.includes(needle)) {
    throw new Error(`Expected ${label} in ${file}`);
  }
}

function main() {
  const packageJson = "package.json";
  const runtimeMatrix = "docs/operations/runtime-validation-matrix.md";
  const governanceDoc = "docs/operations/playbook-admin-governance-and-rollout.md";

  const step106Verifier = "scripts/verify-step-106-playbook-admin-crud-ui-api-parity-and-route-wiring.js";
  const step107Verifier =
    "scripts/verify-step-107-playbook-version-authoring-lifecycle-actions-and-immutability-aware-admin-surfaces.js";
  const step108Verifier =
    "scripts/verify-step-108-playbook-consumer-integration-deep-linking-selection-ux-and-dependency-visibility.js";

  const playbookCatalog = "apps/web-console/src/features/admin/catalog/playbooks-catalog-screen.tsx";
  const playbookDetail = "apps/web-console/src/features/admin/catalog/playbook-detail-screen.tsx";
  const versionForm = "apps/web-console/src/features/admin/catalog/playbook-version-form.tsx";
  const campaignCreate = "apps/web-console/src/features/admin/campaigns/campaign-create-screen.tsx";
  const playbookNewRoute = "apps/web-console/src/app/(protected)/admin/playbooks/new/page.tsx";
  const playbookEditRoute = "apps/web-console/src/app/(protected)/admin/playbooks/[playbookId]/edit/page.tsx";
  const versionNewRoute = "apps/web-console/src/app/(protected)/admin/playbooks/[playbookId]/versions/new/page.tsx";
  const versionEditRoute =
    "apps/web-console/src/app/(protected)/admin/playbooks/[playbookId]/versions/[versionId]/edit/page.tsx";

  [
    packageJson,
    runtimeMatrix,
    governanceDoc,
    step106Verifier,
    step107Verifier,
    step108Verifier,
    playbookCatalog,
    playbookDetail,
    versionForm,
    campaignCreate,
    playbookNewRoute,
    playbookEditRoute,
    versionNewRoute,
    versionEditRoute
  ].forEach(ensureExists);

  ensureContains(packageJson, "step109:playbook-admin-rollout-verification-runtime-governance-and-operational-guidance", "step109 script wiring");
  ensureContains(
    packageJson,
    "verify:step109-playbook-admin-rollout-verification-runtime-governance-and-operational-guidance",
    "verify step109 script wiring"
  );

  ensureContains(governanceDoc, "Playbook vs playbook version responsibilities", "playbook/version responsibility guidance");
  ensureContains(governanceDoc, "Create/edit/delete rules", "CRUD policy section");
  ensureContains(governanceDoc, "Approve/deprecate workflow", "lifecycle workflow section");
  ensureContains(governanceDoc, "Immutability guardrails", "immutability policy section");
  ensureContains(governanceDoc, "Recommended admin workflow", "recommended workflow section");
  ensureContains(governanceDoc, "Rollback", "rollback section");

  ensureContains(runtimeMatrix, "RUNTIME109-PLAYBOOK-001", "step109 runtime matrix row id");
  ensureContains(runtimeMatrix, "playbook_admin_governance", "step109 runtime matrix area");
  ensureContains(runtimeMatrix, "pnpm step109:playbook-admin-rollout-verification-runtime-governance-and-operational-guidance", "step109 runtime execution command");
  ensureContains(runtimeMatrix, "docs/operations/playbook-admin-governance-and-rollout.md", "step109 governance doc evidence reference");

  ensureContains(playbookCatalog, "window.confirm", "playbook delete confirmation remains explicit");
  ensureContains(playbookDetail, "Immutability guardrail", "immutability warning surface");
  ensureContains(versionForm, "isImmutabilityGuardrailError", "backend-only mutability guardrail parsing");
  ensureContains(campaignCreate, "★ approved", "approved version emphasis in campaign selector");

  ensureContains(playbookNewRoute, "SurfaceGuard", "playbook create route RBAC guard");
  ensureContains(playbookEditRoute, "SurfaceGuard", "playbook edit route RBAC guard");
  ensureContains(versionNewRoute, "SurfaceGuard", "playbook version create route RBAC guard");
  ensureContains(versionEditRoute, "SurfaceGuard", "playbook version edit route RBAC guard");
  ensureContains(governanceDoc, "admin-only", "admin-only mutation expectation in docs");

  console.log("verify-step-109-playbook-admin-rollout-verification-runtime-governance-and-operational-guidance:ok", {
    verified: [
      packageJson,
      runtimeMatrix,
      governanceDoc,
      step106Verifier,
      step107Verifier,
      step108Verifier,
      playbookCatalog,
      playbookDetail,
      versionForm,
      campaignCreate,
      playbookNewRoute,
      playbookEditRoute,
      versionNewRoute,
      versionEditRoute
    ]
  });
}

main();

