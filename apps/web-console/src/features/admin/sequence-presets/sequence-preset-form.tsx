"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createAdminCatalogApi } from "@/features/admin/catalog/api/admin-catalog-api";
import { asArray, asNumber, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import {
  createSequencePresetsApi,
  type SequencePresetMutationInput,
  type SequencePresetRecord,
  type SequencePresetStepInput
} from "./api/sequence-presets-api";

const TEMPLATE_TYPES = ["FIRST_TOUCH", "FOLLOW_UP_1", "FOLLOW_UP_2", "FOLLOW_UP_3", "BREAKUP", "MANUAL_REPLY_SUGGESTION"] as const;
const PRESET_STATUSES = ["DRAFT", "APPROVED", "ARCHIVED"] as const;

const DEFAULT_STEPS = [
  { stepNumber: 1, stepType: "EMAIL", waitDays: 0, recommendedTemplateTypes: ["FIRST_TOUCH"] },
  { stepNumber: 2, stepType: "EMAIL", waitDays: 2, recommendedTemplateTypes: ["FOLLOW_UP_1"] }
] as const;

type FormValues = {
  playbookId: string;
  name: string;
  status: "" | (typeof PRESET_STATUSES)[number];
  stepDefinitionsText: string;
};

function readSteps(record: SequencePresetRecord | null | undefined): string {
  const steps = asArray(record?.stepDefinitions);
  if (steps.length === 0) {
    return JSON.stringify(DEFAULT_STEPS, null, 2);
  }
  return JSON.stringify(steps, null, 2);
}

function fromRecord(record: SequencePresetRecord | null | undefined): FormValues {
  return {
    playbookId: asString(record?.playbookId, ""),
    name: asString(record?.name, ""),
    status: asString(record?.status, "") as "" | (typeof PRESET_STATUSES)[number],
    stepDefinitionsText: readSteps(record)
  };
}

function isTemplateType(value: string): value is (typeof TEMPLATE_TYPES)[number] {
  return TEMPLATE_TYPES.includes(value as (typeof TEMPLATE_TYPES)[number]);
}

function parseSteps(raw: string): SequencePresetStepInput[] {
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("Step definitions must be a non-empty JSON array.");
  }

  return parsed.map((step, index) => {
    const row = typeof step === "object" && step ? (step as Record<string, unknown>) : {};
    const stepNumber = Number(row.stepNumber);
    const stepType = asString(row.stepType, "");
    const waitDays = Number(row.waitDays);
    const recommended = asArray(row.recommendedTemplateTypes)
      .map((item) => asString(item, ""))
      .filter(isTemplateType);

    if (!Number.isFinite(stepNumber) || Math.trunc(stepNumber) < 1) {
      throw new Error(`Step ${index + 1}: stepNumber must be an integer >= 1.`);
    }
    if (!stepType) {
      throw new Error(`Step ${index + 1}: stepType is required.`);
    }
    if (!Number.isFinite(waitDays) || Math.trunc(waitDays) < 0) {
      throw new Error(`Step ${index + 1}: waitDays must be an integer >= 0.`);
    }
    if (recommended.length === 0) {
      throw new Error(`Step ${index + 1}: recommendedTemplateTypes must include at least one supported template type.`);
    }

    return {
      stepNumber: Math.trunc(stepNumber),
      stepType,
      waitDays: Math.trunc(waitDays),
      recommendedTemplateTypes: recommended
    };
  });
}

export function SequencePresetForm({
  mode,
  initial,
  onSuccess
}: {
  mode: "create" | "edit";
  initial?: SequencePresetRecord | null;
  onSuccess?: (record: SequencePresetRecord) => void;
}) {
  const api = useApi();
  const searchParams = useSearchParams();
  const presetsApi = useMemo(() => createSequencePresetsApi(api), [api]);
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
      const stepDefinitions = parseSteps(values.stepDefinitionsText);
      const payload: SequencePresetMutationInput = {
        playbookId: values.playbookId,
        name: values.name,
        status: values.status || undefined,
        stepDefinitions
      };

      const result =
        mode === "create"
          ? await presetsApi.create(payload)
          : await presetsApi.update(asString(initial?.id, ""), {
              name: payload.name,
              status: payload.status,
              stepDefinitions: payload.stepDefinitions
            });

      setNotice(mode === "create" ? `Sequence preset created: ${asString(result.id)}` : `Sequence preset updated: ${asString(result.id)}`);
      setEvidence(getMutationEvidence(result));
      onSuccess?.(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${mode} sequence preset`);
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
          Need to verify playbook dependencies first?{" "}
          <a href={values.playbookId ? `/admin/playbooks/${encodeURIComponent(values.playbookId)}` : "/admin/playbooks"}>
            Open playbook detail
          </a>
        </small>
      </label>

      <label>
        Preset name
        <input value={values.name} onChange={(e) => setValues((prev) => ({ ...prev, name: e.target.value }))} required disabled={submitting} />
      </label>

      <label>
        Status (optional)
        <select
          value={values.status}
          onChange={(e) => setValues((prev) => ({ ...prev, status: e.target.value as "" | (typeof PRESET_STATUSES)[number] }))}
          disabled={submitting}
        >
          <option value="">Default server status</option>
          {PRESET_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </label>

      <label>
        Step definitions (JSON array)
        <textarea
          value={values.stepDefinitionsText}
          onChange={(e) => setValues((prev) => ({ ...prev, stepDefinitionsText: e.target.value }))}
          rows={16}
          required
          disabled={submitting}
        />
      </label>
      <small>
        Each item needs <code>stepNumber</code>, <code>stepType</code>, <code>waitDays</code>, and <code>recommendedTemplateTypes</code>.
      </small>

      <button type="submit" disabled={submitting || loadingPlaybooks || !values.playbookId}>
        {submitting ? (mode === "create" ? "Creating…" : "Saving…") : mode === "create" ? "Create sequence preset" : "Save sequence preset"}
      </button>
    </form>
  );
}

