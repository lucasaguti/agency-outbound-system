"use client";

import { useMemo, useState, type FormEvent } from "react";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import {
  createSuppressionsApi,
  type CreateSuppressionInput,
  type SuppressionReason,
  type SuppressionRecord,
  type SuppressionScope,
  type UpdateSuppressionInput
} from "./api/suppressions-api";

const SUPPRESSION_SCOPES: SuppressionScope[] = ["GLOBAL", "CLIENT", "CAMPAIGN"];
const SUPPRESSION_REASONS: SuppressionReason[] = [
  "HARD_BOUNCE",
  "SPAM_COMPLAINT",
  "DO_NOT_CONTACT",
  "UNSUBSCRIBE",
  "EXISTING_CUSTOMER",
  "DUPLICATE",
  "EXCLUDED_ACCOUNT",
  "COOLDOWN",
  "LEGAL_REQUEST",
  "INVALID_EMAIL"
];

type FormValues = {
  scope: SuppressionScope;
  reason: SuppressionReason;
  clientId: string;
  campaignId: string;
  contactId: string;
  email: string;
  cooldownEndsAt: string;
  sourceCampaignId: string;
  sourceThreadId: string;
  activeFlag: boolean;
};

export type SuppressionFormPrefill = Partial<FormValues>;

function fromRecord(record: SuppressionRecord | null | undefined): FormValues {
  return {
    scope: (asString(record?.scope, "CAMPAIGN") as SuppressionScope) ?? "CAMPAIGN",
    reason: (asString(record?.reason, "COOLDOWN") as SuppressionReason) ?? "COOLDOWN",
    clientId: asString(record?.clientId, "") === "—" ? "" : asString(record?.clientId, ""),
    campaignId: asString(record?.campaignId, "") === "—" ? "" : asString(record?.campaignId, ""),
    contactId: asString(record?.contactId, "") === "—" ? "" : asString(record?.contactId, ""),
    email: asString(record?.email, "") === "—" ? "" : asString(record?.email, ""),
    cooldownEndsAt: asString(record?.cooldownEndsAt, "") === "—" ? "" : asString(record?.cooldownEndsAt, ""),
    sourceCampaignId: asString(record?.sourceCampaignId, "") === "—" ? "" : asString(record?.sourceCampaignId, ""),
    sourceThreadId: asString(record?.sourceThreadId, "") === "—" ? "" : asString(record?.sourceThreadId, ""),
    activeFlag: record?.activeFlag === false ? false : true
  };
}

function toIsoDateTime(value: string): string | undefined {
  if (!value.trim()) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

export function SuppressionForm({
  mode,
  initial,
  prefill,
  onSuccess
}: {
  mode: "create" | "edit";
  initial?: SuppressionRecord | null;
  prefill?: SuppressionFormPrefill;
  onSuccess?: (record: SuppressionRecord) => void;
}) {
  const api = useApi();
  const suppressionsApi = useMemo(() => createSuppressionsApi(api), [api]);
  const [values, setValues] = useState<FormValues>({ ...fromRecord(initial), ...prefill });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<MutationEvidence | null>(null);

  function validate(): string | null {
    if (!values.contactId && !values.email) {
      return "Either contactId or email is required.";
    }
    if (values.scope === "CLIENT" && !values.clientId) {
      return "clientId is required for CLIENT scope.";
    }
    if (values.scope === "CAMPAIGN" && !values.campaignId) {
      return "campaignId is required for CAMPAIGN scope.";
    }
    return null;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const validation = validate();
    if (validation) {
      setError(validation);
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);
    setEvidence(null);

    try {
      const result =
        mode === "create"
          ? await suppressionsApi.create({
              scope: values.scope,
              reason: values.reason,
              clientId: values.clientId || undefined,
              campaignId: values.campaignId || undefined,
              contactId: values.contactId || undefined,
              email: values.email || undefined,
              cooldownEndsAt: toIsoDateTime(values.cooldownEndsAt),
              sourceCampaignId: values.sourceCampaignId || undefined,
              sourceThreadId: values.sourceThreadId || undefined
            } satisfies CreateSuppressionInput)
          : await suppressionsApi.update(asString(initial?.id, ""), {
              reason: values.reason,
              activeFlag: values.activeFlag,
              cooldownEndsAt: values.cooldownEndsAt ? toIsoDateTime(values.cooldownEndsAt) : null,
              sourceCampaignId: values.sourceCampaignId || undefined,
              sourceThreadId: values.sourceThreadId || undefined
            } satisfies UpdateSuppressionInput);

      setNotice(mode === "create" ? `Suppression created: ${asString(result.id)}` : `Suppression updated: ${asString(result.id)}`);
      setEvidence(getMutationEvidence(result));
      onSuccess?.(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${mode} suppression`);
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
      <MutationStatus error={error} notice={notice} evidence={evidence} />

      <label>
        Scope
        <select
          value={values.scope}
          onChange={(e) => setValues((prev) => ({ ...prev, scope: e.target.value as SuppressionScope }))}
          disabled={submitting || mode === "edit"}
        >
          {SUPPRESSION_SCOPES.map((scope) => (
            <option key={scope} value={scope}>
              {scope}
            </option>
          ))}
        </select>
      </label>

      <label>
        Reason
        <select
          value={values.reason}
          onChange={(e) => setValues((prev) => ({ ...prev, reason: e.target.value as SuppressionReason }))}
          disabled={submitting}
        >
          {SUPPRESSION_REASONS.map((reason) => (
            <option key={reason} value={reason}>
              {reason}
            </option>
          ))}
        </select>
      </label>

      <label>
        Client ID
        <input value={values.clientId} onChange={(e) => setValues((prev) => ({ ...prev, clientId: e.target.value }))} disabled={submitting || mode === "edit"} />
      </label>

      <label>
        Campaign ID
        <input
          value={values.campaignId}
          onChange={(e) => setValues((prev) => ({ ...prev, campaignId: e.target.value }))}
          disabled={submitting || mode === "edit"}
        />
      </label>

      <label>
        Contact ID
        <input value={values.contactId} onChange={(e) => setValues((prev) => ({ ...prev, contactId: e.target.value }))} disabled={submitting || mode === "edit"} />
      </label>

      <label>
        Email
        <input value={values.email} onChange={(e) => setValues((prev) => ({ ...prev, email: e.target.value }))} disabled={submitting || mode === "edit"} />
      </label>

      <label>
        Cooldown ends at (ISO datetime)
        <input
          value={values.cooldownEndsAt}
          onChange={(e) => setValues((prev) => ({ ...prev, cooldownEndsAt: e.target.value }))}
          placeholder="2026-01-01T00:00:00.000Z"
          disabled={submitting}
        />
      </label>

      <label>
        Source campaign ID
        <input value={values.sourceCampaignId} onChange={(e) => setValues((prev) => ({ ...prev, sourceCampaignId: e.target.value }))} disabled={submitting} />
      </label>

      <label>
        Source thread ID
        <input value={values.sourceThreadId} onChange={(e) => setValues((prev) => ({ ...prev, sourceThreadId: e.target.value }))} disabled={submitting} />
      </label>

      {mode === "edit" ? (
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <input
            type="checkbox"
            checked={values.activeFlag}
            onChange={(e) => setValues((prev) => ({ ...prev, activeFlag: e.target.checked }))}
            disabled={submitting}
          />
          Active suppression
        </label>
      ) : null}

      <button type="submit" disabled={submitting}>
        {submitting ? (mode === "create" ? "Creating…" : "Saving…") : mode === "create" ? "Create suppression" : "Save suppression"}
      </button>
    </form>
  );
}

