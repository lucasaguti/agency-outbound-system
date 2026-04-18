"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createAdminCatalogApi } from "@/features/admin/catalog/api/admin-catalog-api";
import { asArray, asNumber, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createTemplatesApi, type TemplateMutationInput, type TemplateRecord } from "./api/templates-api";

const TEMPLATE_TYPES = ["FIRST_TOUCH", "FOLLOW_UP_1", "FOLLOW_UP_2", "FOLLOW_UP_3", "BREAKUP", "MANUAL_REPLY_SUGGESTION"] as const;
const TEMPLATE_STATUSES = ["DRAFT", "APPROVED", "ARCHIVED"] as const;
const PERSONALIZATION_MODES = ["MINIMAL", "LIGHT", "DEEP"] as const;

type FormValues = {
  playbookId: string;
  templateName: string;
  templateType: (typeof TEMPLATE_TYPES)[number];
  status: "" | (typeof TEMPLATE_STATUSES)[number];
  subjectFramework: string;
  bodyFramework: string;
  usageNotes: string;
  maxIdeasAllowed: string;
  personalizationModeSupported: "" | (typeof PERSONALIZATION_MODES)[number];
};

function fromRecord(record: TemplateRecord | null | undefined): FormValues {
  return {
    playbookId: asString(record?.playbookId, ""),
    templateName: asString(record?.templateName, ""),
    templateType: (asString(record?.templateType, "FIRST_TOUCH") as (typeof TEMPLATE_TYPES)[number]) ?? "FIRST_TOUCH",
    status: asString(record?.status, "") as "" | (typeof TEMPLATE_STATUSES)[number],
    subjectFramework: asString(record?.subjectFramework, ""),
    bodyFramework: asString(record?.bodyFramework, ""),
    usageNotes: asString(record?.usageNotes, ""),
    maxIdeasAllowed: typeof record?.maxIdeasAllowed === "number" ? String(asNumber(record.maxIdeasAllowed)) : "",
    personalizationModeSupported: asString(record?.personalizationModeSupported, "") as "" | (typeof PERSONALIZATION_MODES)[number]
  };
}

function readOptionalInt(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : undefined;
}

export function TemplateForm({
  mode,
  initial,
  onSuccess
}: {
  mode: "create" | "edit";
  initial?: TemplateRecord | null;
  onSuccess?: (record: TemplateRecord) => void;
}) {
  const api = useApi();
  const searchParams = useSearchParams();
  const templatesApi = useMemo(() => createTemplatesApi(api), [api]);
  const catalogApi = useMemo(() => createAdminCatalogApi(api), [api]);

  const [playbooks, setPlaybooks] = useState<Array<Record<string, unknown>>>([]);
  const [values, setValues] = useState<FormValues>(() => fromRecord(initial));
  const [loadingPlaybooks, setLoadingPlaybooks] = useState(mode === "create");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<MutationEvidence | null>(null);

  useEffect(() => {
    if (mode !== "create") {
      setLoadingPlaybooks(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const rows = await catalogApi.listPlaybooks();
        if (cancelled) return;
        setPlaybooks(rows);
        if (!values.playbookId) {
          const first = asString(rows[0]?.id, "");
          if (first) setValues((prev) => ({ ...prev, playbookId: first }));
        }
      } finally {
        if (!cancelled) setLoadingPlaybooks(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [catalogApi, mode]);

  useEffect(() => {
    if (mode !== "create") return;
    const fromQuery = asString(searchParams.get("playbookId"), "");
    if (!fromQuery) return;
    setValues((prev) => ({ ...prev, playbookId: prev.playbookId || fromQuery }));
  }, [mode, searchParams]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setError(null);
    setNotice(null);
    setEvidence(null);

    try {
      const payload: TemplateMutationInput = {
        playbookId: values.playbookId,
        templateName: values.templateName,
        templateType: values.templateType,
        bodyFramework: values.bodyFramework,
        status: values.status || undefined,
        subjectFramework: values.subjectFramework || undefined,
        usageNotes: values.usageNotes || undefined,
        maxIdeasAllowed: readOptionalInt(values.maxIdeasAllowed),
        personalizationModeSupported: values.personalizationModeSupported || undefined
      };

      const result =
        mode === "create"
          ? await templatesApi.create(payload)
          : await templatesApi.update(asString(initial?.id, ""), payload);

      setNotice(mode === "create" ? `Template created: ${asString(result.id)}` : `Template updated: ${asString(result.id)}`);
      setEvidence(getMutationEvidence(result));
      onSuccess?.(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${mode} template`);
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
      <MutationStatus error={error} notice={notice} evidence={evidence} />

      <label>
        Playbook
        <select
          value={values.playbookId}
          onChange={(e) => setValues((prev) => ({ ...prev, playbookId: e.target.value }))}
          required
          disabled={submitting || loadingPlaybooks || mode === "edit"}
        >
          <option value="">Select playbook</option>
          {asArray(playbooks).map((playbook, index) => (
            <option key={asString(playbook.id, `playbook-${index}`)} value={asString(playbook.id, "")}> 
              {asString(playbook.playbookName)} ({asString(playbook.status, "n/a")})
            </option>
          ))}
        </select>
        <small style={{ display: "block", marginTop: 4 }}>
          Need to inspect versions/dependencies first?{" "}
          <a href={values.playbookId ? `/admin/playbooks/${encodeURIComponent(values.playbookId)}` : "/admin/playbooks"}>
            Open playbook detail
          </a>
        </small>
      </label>

      <label>
        Template name
        <input value={values.templateName} onChange={(e) => setValues((prev) => ({ ...prev, templateName: e.target.value }))} required disabled={submitting} />
      </label>

      <label>
        Template type
        <select
          value={values.templateType}
          onChange={(e) => setValues((prev) => ({ ...prev, templateType: e.target.value as (typeof TEMPLATE_TYPES)[number] }))}
          disabled={submitting}
        >
          {TEMPLATE_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </label>

      <label>
        Status (optional)
        <select
          value={values.status}
          onChange={(e) => setValues((prev) => ({ ...prev, status: e.target.value as "" | (typeof TEMPLATE_STATUSES)[number] }))}
          disabled={submitting}
        >
          <option value="">Default server status</option>
          {TEMPLATE_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </label>

      <label>
        Subject framework
        <input value={values.subjectFramework} onChange={(e) => setValues((prev) => ({ ...prev, subjectFramework: e.target.value }))} disabled={submitting} />
      </label>

      <label>
        Body framework
        <textarea
          value={values.bodyFramework}
          onChange={(e) => setValues((prev) => ({ ...prev, bodyFramework: e.target.value }))}
          rows={4}
          required
          disabled={submitting}
        />
      </label>

      <label>
        Usage notes
        <textarea value={values.usageNotes} onChange={(e) => setValues((prev) => ({ ...prev, usageNotes: e.target.value }))} rows={3} disabled={submitting} />
      </label>

      <label>
        Max ideas allowed
        <input
          type="number"
          min={1}
          value={values.maxIdeasAllowed}
          onChange={(e) => setValues((prev) => ({ ...prev, maxIdeasAllowed: e.target.value }))}
          disabled={submitting}
        />
      </label>

      <label>
        Personalization mode supported
        <select
          value={values.personalizationModeSupported}
          onChange={(e) =>
            setValues((prev) => ({ ...prev, personalizationModeSupported: e.target.value as "" | (typeof PERSONALIZATION_MODES)[number] }))
          }
          disabled={submitting}
        >
          <option value="">Not specified</option>
          {PERSONALIZATION_MODES.map((modeValue) => (
            <option key={modeValue} value={modeValue}>
              {modeValue}
            </option>
          ))}
        </select>
      </label>

      <button type="submit" disabled={submitting || loadingPlaybooks || !values.playbookId}>
        {submitting ? (mode === "create" ? "Creating…" : "Saving…") : mode === "create" ? "Create template" : "Save template"}
      </button>
    </form>
  );
}

