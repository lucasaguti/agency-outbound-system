/* eslint-disable no-console */

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:4000";
const OPERATOR_EMAIL = process.env.STEP48_OPERATOR_EMAIL ?? "operator@agency.test";
const OPERATOR_PASSWORD = process.env.STEP48_OPERATOR_PASSWORD ?? "Password123!";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function req(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "content-type": "application/json",
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const text = await response.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
  }
  return { ok: response.ok, status: response.status, json };
}

function unwrap(res, label) {
  if (!res.ok) throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.json)}`);
  return res.json?.data ?? res.json;
}

async function loginOperator() {
  const auth = unwrap(
    await req("/auth/login", {
      method: "POST",
      body: { principalType: "operator", email: OPERATOR_EMAIL, password: OPERATOR_PASSWORD }
    }),
    "operator login"
  );
  return auth?.accessToken ?? auth?.token;
}

async function ensurePlaybook(token) {
  const playbooks = unwrap(await req("/playbooks", { token }), "list playbooks");
  const first = Array.isArray(playbooks) ? playbooks.find((row) => typeof row?.id === "string") : undefined;
  if (first?.id) return first.id;

  const unique = Date.now().toString(36);
  const created = unwrap(
    await req("/playbooks", {
      method: "POST",
      token,
      body: {
        name: `Step48 Playbook ${unique}`,
        slug: `step48-playbook-${unique}`,
        industryName: "Software",
        defaultHandoffType: "SALES"
      }
    }),
    "create playbook"
  );

  return created?.id;
}

async function main() {
  const token = await loginOperator();
  const playbookId = await ensurePlaybook(token);
  assert(typeof playbookId === "string" && playbookId.length > 0, "playbook id missing");

  const unique = Date.now().toString(36);

  const template = unwrap(
    await req("/templates", {
      method: "POST",
      token,
      body: {
        playbookId,
        templateName: `Step48 Template ${unique}`,
        templateType: "FIRST_TOUCH",
        bodyFramework: "Step48 body framework",
        subjectFramework: "Step48 subject framework",
        maxIdeasAllowed: 1,
        personalizationModeSupported: "MINIMAL"
      }
    }),
    "create template"
  );
  const templateId = template?.id;
  assert(typeof templateId === "string", "template id missing after create");

  const templateUpdated = unwrap(
    await req(`/templates/${encodeURIComponent(templateId)}`, {
      method: "PATCH",
      token,
      body: {
        templateName: `Step48 Template Updated ${unique}`,
        usageNotes: "updated in smoke"
      }
    }),
    "update template"
  );
  assert(templateUpdated?.templateName?.includes("Updated"), "template update did not persist");

  const templateApproved = unwrap(
    await req(`/templates/${encodeURIComponent(templateId)}/approve`, {
      method: "POST",
      token
    }),
    "approve template"
  );
  assert(templateApproved?.status === "APPROVED", "template should be approved");

  const templateArchived = unwrap(
    await req(`/templates/${encodeURIComponent(templateId)}/archive`, {
      method: "POST",
      token
    }),
    "archive template"
  );
  assert(templateArchived?.status === "ARCHIVED", "template should be archived");

  const preset = unwrap(
    await req("/sequence-presets", {
      method: "POST",
      token,
      body: {
        playbookId,
        name: `Step48 Preset ${unique}`,
        stepDefinitions: [
          { stepNumber: 1, stepType: "EMAIL", waitDays: 0, recommendedTemplateTypes: ["FIRST_TOUCH"] },
          { stepNumber: 2, stepType: "EMAIL", waitDays: 2, recommendedTemplateTypes: ["FOLLOW_UP_1"] }
        ]
      }
    }),
    "create sequence preset"
  );
  const presetId = preset?.id;
  assert(typeof presetId === "string", "sequence preset id missing after create");

  const presetUpdated = unwrap(
    await req(`/sequence-presets/${encodeURIComponent(presetId)}`, {
      method: "PATCH",
      token,
      body: {
        name: `Step48 Preset Updated ${unique}`,
        stepDefinitions: [
          { stepNumber: 1, stepType: "EMAIL", waitDays: 0, recommendedTemplateTypes: ["FIRST_TOUCH"] },
          { stepNumber: 2, stepType: "EMAIL", waitDays: 3, recommendedTemplateTypes: ["FOLLOW_UP_1"] }
        ]
      }
    }),
    "update sequence preset"
  );
  assert(presetUpdated?.name?.includes("Updated"), "sequence preset update did not persist");

  const presetApproved = unwrap(
    await req(`/sequence-presets/${encodeURIComponent(presetId)}/approve`, {
      method: "POST",
      token
    }),
    "approve sequence preset"
  );
  assert(presetApproved?.status === "APPROVED", "sequence preset should be approved");

  const presetDeleted = unwrap(
    await req(`/sequence-presets/${encodeURIComponent(presetId)}`, {
      method: "DELETE",
      token
    }),
    "delete sequence preset"
  );
  assert(presetDeleted?.deleted === true, "sequence preset delete should return deleted=true");

  console.log("step48-templates-sequence-presets-admin-surfaces-smoke:ok", {
    playbookId,
    templateId,
    templateStatus: templateArchived?.status,
    presetId,
    presetDeleted: presetDeleted?.deleted
  });
}

main().catch((error) => {
  console.error("step48-templates-sequence-presets-admin-surfaces-smoke:fail", {
    message: error?.message ?? String(error)
  });
  process.exitCode = 1;
});

