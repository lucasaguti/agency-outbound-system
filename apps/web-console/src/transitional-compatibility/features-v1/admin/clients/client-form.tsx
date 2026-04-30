"use client";

import { useMemo, useState, type FormEvent } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
import { asNumber, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { type ClientRecord, type ClientStatus, type CommercialModelType, createClientsApi } from "./api/clients-api";

const CLIENT_STATUSES: ClientStatus[] = ["ONBOARDING", "ACTIVE", "PAUSED", "INACTIVE"];
const COMMERCIAL_MODEL_TYPES: CommercialModelType[] = ["BASE_PLUS_HANDOFF", "PILOT", "FIXED_FEE"];

type ClientFormValues = {
  legalName: string;
  displayName: string;
  status: ClientStatus;
  industryPlaybookId: string;
  primaryContactName: string;
  primaryContactEmail: string;
  commercialModelType: CommercialModelType | "";
  estimatedMonthlyContractValue: string;
};

function fromRecord(record: ClientRecord | null | undefined): ClientFormValues {
  return {
    legalName: asString(record?.legalName, ""),
    displayName: asString(record?.displayName, ""),
    status: (asString(record?.status, "ONBOARDING") as ClientStatus) || "ONBOARDING",
    industryPlaybookId: asString(record?.industryPlaybookId, ""),
    primaryContactName: asString(record?.primaryContactName, ""),
    primaryContactEmail: asString(record?.primaryContactEmail, ""),
    commercialModelType: asString(record?.commercialModelType, "") as CommercialModelType | "",
    estimatedMonthlyContractValue:
      record && typeof record.estimatedMonthlyContractValue === "number"
        ? String(asNumber(record.estimatedMonthlyContractValue, 0))
        : ""
  };
}

export function ClientForm({
  mode,
  initial,
  onSuccess
}: {
  mode: "create" | "edit";
  initial?: ClientRecord | null;
  onSuccess?: (client: ClientRecord) => void;
}) {
  const api = useApi();
  const clientsApi = useMemo(() => createClientsApi(api), [api]);

  const [values, setValues] = useState<ClientFormValues>(() => fromRecord(initial));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [evidence, setEvidence] = useState<MutationEvidence | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    setEvidence(null);

    try {
      const payload = {
        legalName: values.legalName,
        displayName: values.displayName,
        status: values.status,
        industryPlaybookId: values.industryPlaybookId || undefined,
        primaryContactName: values.primaryContactName,
        primaryContactEmail: values.primaryContactEmail,
        commercialModelType: values.commercialModelType || undefined,
        estimatedMonthlyContractValue:
          values.estimatedMonthlyContractValue.trim().length > 0
            ? Number(values.estimatedMonthlyContractValue)
            : undefined
      };

      const result =
        mode === "create"
          ? await clientsApi.create(payload)
          : await clientsApi.update(asString(initial?.id, ""), payload);

      setNotice(mode === "create" ? `Client created: ${asString(result.id)}` : `Client updated: ${asString(result.id)}`);
      setEvidence(getMutationEvidence(result));
      onSuccess?.(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${mode} client`);
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
      <MutationStatus error={error} notice={notice} evidence={evidence} />
      <label>
        Legal name
        <input value={values.legalName} onChange={(e) => setValues((p) => ({ ...p, legalName: e.target.value }))} required disabled={submitting} />
      </label>
      <label>
        Display name
        <input
          value={values.displayName}
          onChange={(e) => setValues((p) => ({ ...p, displayName: e.target.value }))}
          required
          disabled={submitting}
        />
      </label>
      <label>
        Status
        <select value={values.status} onChange={(e) => setValues((p) => ({ ...p, status: e.target.value as ClientStatus }))} disabled={submitting}>
          {CLIENT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </label>
      <label>
        Primary contact name
        <input
          value={values.primaryContactName}
          onChange={(e) => setValues((p) => ({ ...p, primaryContactName: e.target.value }))}
          required
          disabled={submitting}
        />
      </label>
      <label>
        Primary contact email
        <input
          type="email"
          value={values.primaryContactEmail}
          onChange={(e) => setValues((p) => ({ ...p, primaryContactEmail: e.target.value }))}
          required
          disabled={submitting}
        />
      </label>
      <label>
        Industry playbook id
        <input
          value={values.industryPlaybookId}
          onChange={(e) => setValues((p) => ({ ...p, industryPlaybookId: e.target.value }))}
          disabled={submitting}
        />
      </label>
      <label>
        Commercial model
        <select
          value={values.commercialModelType}
          onChange={(e) => setValues((p) => ({ ...p, commercialModelType: e.target.value as CommercialModelType | "" }))}
          disabled={submitting}
        >
          <option value="">(unset)</option>
          {COMMERCIAL_MODEL_TYPES.map((model) => (
            <option key={model} value={model}>
              {model}
            </option>
          ))}
        </select>
      </label>
      <label>
        Estimated monthly contract value
        <input
          type="number"
          min={0}
          value={values.estimatedMonthlyContractValue}
          onChange={(e) => setValues((p) => ({ ...p, estimatedMonthlyContractValue: e.target.value }))}
          disabled={submitting}
        />
      </label>
      <button type="submit" disabled={submitting}>
        {submitting ? (mode === "create" ? "Creating…" : "Saving…") : mode === "create" ? "Create client" : "Save client"}
      </button>
    </form>
  );
}

