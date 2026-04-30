"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asString } from "@/features/admin/shared/value-utils";
import { ApiError } from "@/lib/errors/api-error";
import { useApi } from "@/providers/api-provider";
import { createAdminCatalogApi, type PlaybookVersionMutationInput } from "./api/admin-catalog-api";

type CatalogRecord = Record<string, unknown>;

type FormValues = {
  versionLabel: string;
  handoffType: string;
  defaultSequencePresetId: string;
  benchmarkProfileId: string;
  qualificationRulesetText: string;
  exclusionRulesetText: string;
  sequenceRulesetText: string;
  replyTaxonomyText: string;
  reportingDefaultsText: string;
  copyQaRulesetText: string;
  offerQaRulesetText: string;
  icpQaRulesetText: string;
};

function readObjectText(value: unknown): string {
  if (value && typeof value === "object") {
    return JSON.stringify(value, null, 2);
  }
  return "";
}

function fromRecord(record: CatalogRecord | null | undefined): FormValues {
  return {
    versionLabel: asString(record?.versionLabel, ""),
    handoffType: asString(record?.handoffType, ""),
    defaultSequencePresetId: asString(record?.defaultSequencePresetId, ""),
    benchmarkProfileId: asString(record?.benchmarkProfileId, ""),
    qualificationRulesetText: readObjectText(record?.qualificationRuleset),
    exclusionRulesetText: readObjectText(record?.exclusionRuleset),
    sequenceRulesetText: readObjectText(record?.sequenceRuleset),
    replyTaxonomyText: readObjectText(record?.replyTaxonomy),
    reportingDefaultsText: readObjectText(record?.reportingDefaults),
    copyQaRulesetText: readObjectText(record?.copyQaRuleset),
    offerQaRulesetText: readObjectText(record?.offerQaRuleset),
    icpQaRulesetText: readObjectText(record?.icpQaRuleset)
  };
}

function isImmutabilityGuardrailError(err: unknown): boolean {
  const message =
    err instanceof ApiError
      ? `${err.message} ${JSON.stringify(err.details ?? {})}`
      : err instanceof Error
        ? err.message
        : "";
  const normalized = message.toLowerCase();
  return normalized.includes("immutable") && normalized.includes("active campaign");
}

function readObjectField(label: string, raw: string): Record<string, unknown> | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error(`${label} must be valid JSON.`);
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${label} must be a JSON object.`);
  }

  return parsed as Record<string, unknown>;
}

export function PlaybookVersionForm({
  mode,
  playbookId,
  versionId,
  initial,
  onSuccess,
  onImmutabilityBlocked
}: {
  mode: "create" | "edit";
  playbookId: string;
  versionId?: string;
  initial?: CatalogRecord | null;
  onSuccess?: (record: CatalogRecord) => void;
  onImmutabilityBlocked?: (message: string) => void;
}) {
  const api = useApi();
  const catalogApi = useMemo(() => createAdminCatalogApi(api), [api]);

  const [sequencePresets, setSequencePresets] = useState<CatalogRecord[]>([]);
  const [benchmarks, setBenchmarks] = useState<CatalogRecord[]>([]);
  const [values, setValues] = useState<FormValues>(() => fromRecord(initial));
  const [loadingDeps, setLoadingDeps] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoadingDeps(true);
      try {
        const [presetRows, benchmarkRows] = await Promise.all([catalogApi.listSequencePresets(), catalogApi.listBenchmarks()]);
        if (cancelled) return;

        const forPlaybookPresets = presetRows.filter((entry) => asString(entry.playbookId, "") === playbookId);
        const forPlaybookBenchmarks = benchmarkRows.filter((entry) => asString(entry.playbookId, "") === playbookId);

        setSequencePresets(forPlaybookPresets);
        setBenchmarks(forPlaybookBenchmarks);
      } finally {
        if (!cancelled) setLoadingDeps(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [catalogApi, playbookId]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const payload: PlaybookVersionMutationInput = {
        playbookId,
        versionLabel: values.versionLabel,
        handoffType: values.handoffType,
        defaultSequencePresetId: values.defaultSequencePresetId || undefined,
        benchmarkProfileId: values.benchmarkProfileId || undefined,
        qualificationRuleset: readObjectField("Qualification ruleset", values.qualificationRulesetText),
        exclusionRuleset: readObjectField("Exclusion ruleset", values.exclusionRulesetText),
        sequenceRuleset: readObjectField("Sequence ruleset", values.sequenceRulesetText),
        replyTaxonomy: readObjectField("Reply taxonomy", values.replyTaxonomyText),
        reportingDefaults: readObjectField("Reporting defaults", values.reportingDefaultsText),
        copyQaRuleset: readObjectField("Copy QA ruleset", values.copyQaRulesetText),
        offerQaRuleset: readObjectField("Offer QA ruleset", values.offerQaRulesetText),
        icpQaRuleset: readObjectField("ICP QA ruleset", values.icpQaRulesetText)
      };

      const result =
        mode === "create"
          ? await catalogApi.createPlaybookVersion(payload)
          : await catalogApi.updatePlaybookVersion(asString(versionId, ""), {
              versionLabel: payload.versionLabel,
              handoffType: payload.handoffType,
              defaultSequencePresetId: payload.defaultSequencePresetId,
              benchmarkProfileId: payload.benchmarkProfileId,
              qualificationRuleset: payload.qualificationRuleset,
              exclusionRuleset: payload.exclusionRuleset,
              sequenceRuleset: payload.sequenceRuleset,
              replyTaxonomy: payload.replyTaxonomy,
              reportingDefaults: payload.reportingDefaults,
              copyQaRuleset: payload.copyQaRuleset,
              offerQaRuleset: payload.offerQaRuleset,
              icpQaRuleset: payload.icpQaRuleset
            });

      setNotice(mode === "create" ? `Playbook version created: ${asString(result.id)}` : `Playbook version updated: ${asString(result.id)}`);
      onSuccess?.(result);
    } catch (err) {
      if (isImmutabilityGuardrailError(err)) {
        onImmutabilityBlocked?.("This playbook version is immutable while referenced by active campaigns.");
      }
      setError(err instanceof Error ? err.message : `Failed to ${mode} playbook version`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8, background: "#fff" }}>
      <MutationStatus error={error} notice={notice} />

      <p style={{ marginTop: 0, marginBottom: 0, color: "#334155" }}>
        Version payloads drive campaign behavior. Use structured JSON objects for each ruleset field and verify compatibility before approval.
      </p>

      <label>
        Version label
        <input value={values.versionLabel} onChange={(e) => setValues((prev) => ({ ...prev, versionLabel: e.target.value }))} required disabled={submitting} />
      </label>

      <label>
        Handoff type
        <input value={values.handoffType} onChange={(e) => setValues((prev) => ({ ...prev, handoffType: e.target.value }))} required disabled={submitting} />
      </label>

      <label>
        Default sequence preset (optional)
        <select
          value={values.defaultSequencePresetId}
          onChange={(e) => setValues((prev) => ({ ...prev, defaultSequencePresetId: e.target.value }))}
          disabled={submitting || loadingDeps}
        >
          <option value="">Not linked</option>
          {asArray(sequencePresets).map((entry, index) => (
            <option key={asString(entry.id, `preset-${index}`)} value={asString(entry.id, "")}> 
              {asString(entry.name)} ({asString(entry.status, "n/a")})
            </option>
          ))}
        </select>
      </label>

      <label>
        Benchmark profile (optional)
        <select
          value={values.benchmarkProfileId}
          onChange={(e) => setValues((prev) => ({ ...prev, benchmarkProfileId: e.target.value }))}
          disabled={submitting || loadingDeps}
        >
          <option value="">Not linked</option>
          {asArray(benchmarks).map((entry, index) => (
            <option key={asString(entry.id, `benchmark-${index}`)} value={asString(entry.id, "")}> 
              {asString(entry.profileName)}
            </option>
          ))}
        </select>
      </label>

      <label>
        Qualification ruleset (JSON object)
        <textarea value={values.qualificationRulesetText} onChange={(e) => setValues((prev) => ({ ...prev, qualificationRulesetText: e.target.value }))} rows={6} disabled={submitting} />
      </label>

      <label>
        Exclusion ruleset (JSON object)
        <textarea value={values.exclusionRulesetText} onChange={(e) => setValues((prev) => ({ ...prev, exclusionRulesetText: e.target.value }))} rows={6} disabled={submitting} />
      </label>

      <label>
        Sequence ruleset (JSON object)
        <textarea value={values.sequenceRulesetText} onChange={(e) => setValues((prev) => ({ ...prev, sequenceRulesetText: e.target.value }))} rows={6} disabled={submitting} />
      </label>

      <label>
        Reply taxonomy (JSON object)
        <textarea value={values.replyTaxonomyText} onChange={(e) => setValues((prev) => ({ ...prev, replyTaxonomyText: e.target.value }))} rows={6} disabled={submitting} />
      </label>

      <label>
        Reporting defaults (JSON object)
        <textarea value={values.reportingDefaultsText} onChange={(e) => setValues((prev) => ({ ...prev, reportingDefaultsText: e.target.value }))} rows={6} disabled={submitting} />
      </label>

      <label>
        Copy QA ruleset (JSON object)
        <textarea value={values.copyQaRulesetText} onChange={(e) => setValues((prev) => ({ ...prev, copyQaRulesetText: e.target.value }))} rows={6} disabled={submitting} />
      </label>

      <label>
        Offer QA ruleset (JSON object)
        <textarea value={values.offerQaRulesetText} onChange={(e) => setValues((prev) => ({ ...prev, offerQaRulesetText: e.target.value }))} rows={6} disabled={submitting} />
      </label>

      <label>
        ICP QA ruleset (JSON object)
        <textarea value={values.icpQaRulesetText} onChange={(e) => setValues((prev) => ({ ...prev, icpQaRulesetText: e.target.value }))} rows={6} disabled={submitting} />
      </label>

      <button type="submit" disabled={submitting || loadingDeps}>
        {submitting ? (mode === "create" ? "Creating…" : "Saving…") : mode === "create" ? "Create version" : "Save version"}
      </button>
    </form>
  );
}

