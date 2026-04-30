"use client";

import { useMemo, useState, type FormEvent } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createAdminCatalogApi, type PlaybookMutationInput } from "./api/admin-catalog-api";

const PLAYBOOK_STATUSES = ["DRAFT", "ACTIVE", "ARCHIVED"] as const;

type FormValues = {
  name: string;
  slug: string;
  industryName: string;
  defaultHandoffType: string;
  description: string;
  status: "" | (typeof PLAYBOOK_STATUSES)[number];
};

function fromRecord(record: Record<string, unknown> | null | undefined): FormValues {
  return {
    name: asString(record?.name, asString(record?.playbookName, "")),
    slug: asString(record?.slug, ""),
    industryName: asString(record?.industryName, ""),
    defaultHandoffType: asString(record?.defaultHandoffType, ""),
    description: asString(record?.description, ""),
    status: asString(record?.status, "") as "" | (typeof PLAYBOOK_STATUSES)[number]
  };
}

export function PlaybookForm({
  mode,
  initial,
  onSuccess
}: {
  mode: "create" | "edit";
  initial?: Record<string, unknown> | null;
  onSuccess?: (record: Record<string, unknown>) => void;
}) {
  const api = useApi();
  const catalogApi = useMemo(() => createAdminCatalogApi(api), [api]);

  const [values, setValues] = useState<FormValues>(() => fromRecord(initial));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const payload: PlaybookMutationInput = {
        name: values.name,
        slug: values.slug,
        industryName: values.industryName,
        defaultHandoffType: values.defaultHandoffType,
        description: values.description || undefined,
        status: values.status || undefined
      };

      const result =
        mode === "create"
          ? await catalogApi.createPlaybook(payload)
          : await catalogApi.updatePlaybook(asString(initial?.id, ""), payload);

      setNotice(mode === "create" ? `Playbook created: ${asString(result.id)}` : `Playbook updated: ${asString(result.id)}`);
      onSuccess?.(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${mode} playbook`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8, background: "#fff" }}>
      <MutationStatus error={error} notice={notice} />

      <p style={{ marginTop: 0, marginBottom: 0, color: "#334155" }}>
        Playbooks define reusable outbound strategy defaults used by templates, sequence presets, offers, and campaign setup flows.
      </p>

      <label>
        Name
        <input value={values.name} onChange={(e) => setValues((prev) => ({ ...prev, name: e.target.value }))} required disabled={submitting} />
      </label>

      <label>
        Slug
        <input value={values.slug} onChange={(e) => setValues((prev) => ({ ...prev, slug: e.target.value }))} required disabled={submitting} />
      </label>

      <label>
        Industry name
        <input
          value={values.industryName}
          onChange={(e) => setValues((prev) => ({ ...prev, industryName: e.target.value }))}
          required
          disabled={submitting}
        />
      </label>

      <label>
        Default handoff type
        <input
          value={values.defaultHandoffType}
          onChange={(e) => setValues((prev) => ({ ...prev, defaultHandoffType: e.target.value }))}
          required
          disabled={submitting}
        />
      </label>

      <label>
        Description (optional)
        <textarea
          value={values.description}
          onChange={(e) => setValues((prev) => ({ ...prev, description: e.target.value }))}
          rows={4}
          disabled={submitting}
        />
      </label>

      <label>
        Status (optional)
        <select
          value={values.status}
          onChange={(e) => setValues((prev) => ({ ...prev, status: e.target.value as "" | (typeof PLAYBOOK_STATUSES)[number] }))}
          disabled={submitting}
        >
          <option value="">Default server status</option>
          {PLAYBOOK_STATUSES.map((entry) => (
            <option key={entry} value={entry}>
              {entry}
            </option>
          ))}
        </select>
      </label>

      <button type="submit" disabled={submitting}>
        {submitting ? (mode === "create" ? "Creating…" : "Saving…") : mode === "create" ? "Create playbook" : "Save playbook"}
      </button>
    </form>
  );
}

