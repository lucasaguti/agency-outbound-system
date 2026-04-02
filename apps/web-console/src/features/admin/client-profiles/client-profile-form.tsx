"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asBoolean, asNumber, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createClientsApi } from "../clients/api/clients-api";
import { createClientProfilesApi, type ClientProfileMutationInput, type ClientProfileRecord } from "./api/client-profiles-api";
import { TemporalOutboundPolicyFields, type TemporalOutboundPolicyValues } from "./temporal-outbound-policy-fields";

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.length > 0) : [];
}

type FormValues = {
  clientId: string;
  serviceGeographies: string;
  excludedGeographies: string;
  buyerRoleTargets: string;
  activeFlag: boolean;
  replySlaMinutes: string;
  temporal: TemporalOutboundPolicyValues;
  campaignFreezeDefaultDays: string;
  campaignFreezeDefaultMinSent: string;
  maxNewContactsPerDay: string;
  maxTouchesPerContact: string;
  maxActiveThreads: string;
  maxContactsPerAccountWindow: string;
  cooldownDaysNoReply: string;
  cooldownDaysClosedLost: string;
  cooldownDaysDisqualified: string;
  manualReviewThreshold: string;
};

function readCsv(value: string): string[] | undefined {
  const items = value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return items.length > 0 ? items : undefined;
}

function readOptionalInt(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : undefined;
}

function readOptionalFloat(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function fromRecord(record: ClientProfileRecord | null | undefined): FormValues {
  return {
    clientId: asString(record?.clientId, ""),
    serviceGeographies: toStringArray(record?.serviceGeographies).join(", "),
    excludedGeographies: toStringArray(record?.excludedGeographies).join(", "),
    buyerRoleTargets: toStringArray(record?.buyerRoleTargets).join(", "),
    activeFlag: asBoolean(record?.activeFlag, true),
    replySlaMinutes: record && typeof record.replySlaMinutes === "number" ? String(asNumber(record.replySlaMinutes)) : "",
    temporal: {
      allowedSendDays: toStringArray(record?.allowedSendDays),
      allowedSendWindowStartLocal: asString(record?.allowedSendWindowStartLocal, "") === "—" ? "" : asString(record?.allowedSendWindowStartLocal, ""),
      allowedSendWindowEndLocal: asString(record?.allowedSendWindowEndLocal, "") === "—" ? "" : asString(record?.allowedSendWindowEndLocal, "")
    },
    campaignFreezeDefaultDays:
      record && typeof record.campaignFreezeDefaultDays === "number" ? String(asNumber(record.campaignFreezeDefaultDays)) : "",
    campaignFreezeDefaultMinSent:
      record && typeof record.campaignFreezeDefaultMinSent === "number" ? String(asNumber(record.campaignFreezeDefaultMinSent)) : "",
    maxNewContactsPerDay:
      record && typeof record.maxNewContactsPerDay === "number" ? String(asNumber(record.maxNewContactsPerDay)) : "",
    maxTouchesPerContact:
      record && typeof record.maxTouchesPerContact === "number" ? String(asNumber(record.maxTouchesPerContact)) : "",
    maxActiveThreads: record && typeof record.maxActiveThreads === "number" ? String(asNumber(record.maxActiveThreads)) : "",
    maxContactsPerAccountWindow:
      record && typeof record.maxContactsPerAccountWindow === "number" ? String(asNumber(record.maxContactsPerAccountWindow)) : "",
    cooldownDaysNoReply:
      record && typeof record.cooldownDaysNoReply === "number" ? String(asNumber(record.cooldownDaysNoReply)) : "",
    cooldownDaysClosedLost:
      record && typeof record.cooldownDaysClosedLost === "number" ? String(asNumber(record.cooldownDaysClosedLost)) : "",
    cooldownDaysDisqualified:
      record && typeof record.cooldownDaysDisqualified === "number" ? String(asNumber(record.cooldownDaysDisqualified)) : "",
    manualReviewThreshold:
      record && typeof record.manualReviewThreshold === "number" ? String(asNumber(record.manualReviewThreshold)) : ""
  };
}

export function ClientProfileForm({
  mode,
  initial,
  forcedClientId,
  onSuccess
}: {
  mode: "create" | "edit";
  initial?: ClientProfileRecord | null;
  forcedClientId?: string;
  onSuccess?: (record: ClientProfileRecord) => void;
}) {
  const api = useApi();
  const clientsApi = useMemo(() => createClientsApi(api), [api]);
  const profilesApi = useMemo(() => createClientProfilesApi(api), [api]);

  const [clients, setClients] = useState<Array<Record<string, unknown>>>([]);
  const [values, setValues] = useState<FormValues>(() => {
    const next = fromRecord(initial);
    if (forcedClientId) next.clientId = forcedClientId;
    return next;
  });
  const [loadingClients, setLoadingClients] = useState(mode === "create");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<MutationEvidence | null>(null);
  const [temporalError, setTemporalError] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "create") {
      setLoadingClients(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const rows = await clientsApi.list({ includeInactive: true });
        if (cancelled) return;
        setClients(rows);
        if (!forcedClientId && !values.clientId) {
          const first = asString(rows[0]?.id, "");
          if (first) setValues((prev) => ({ ...prev, clientId: first }));
        }
      } finally {
        if (!cancelled) setLoadingClients(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clientsApi, forcedClientId, mode]);

  function validateTemporal(): boolean {
    if (values.temporal.allowedSendDays.length === 0) {
      setTemporalError("Select at least one allowed send day.");
      return false;
    }
    if (
      (values.temporal.allowedSendWindowStartLocal && !values.temporal.allowedSendWindowEndLocal) ||
      (!values.temporal.allowedSendWindowStartLocal && values.temporal.allowedSendWindowEndLocal)
    ) {
      setTemporalError("Provide both local send window start and end, or leave both empty.");
      return false;
    }
    if (
      values.temporal.allowedSendWindowStartLocal &&
      values.temporal.allowedSendWindowEndLocal &&
      values.temporal.allowedSendWindowStartLocal >= values.temporal.allowedSendWindowEndLocal
    ) {
      setTemporalError("Local send window start must be before end.");
      return false;
    }
    setTemporalError(null);
    return true;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (!validateTemporal()) return;

    setSubmitting(true);
    setError(null);
    setNotice(null);
    setEvidence(null);
    try {
      const payload: ClientProfileMutationInput = {
        clientId: forcedClientId || values.clientId,
        serviceGeographies: readCsv(values.serviceGeographies),
        excludedGeographies: readCsv(values.excludedGeographies),
        buyerRoleTargets: readCsv(values.buyerRoleTargets),
        activeFlag: values.activeFlag,
        replySlaMinutes: readOptionalInt(values.replySlaMinutes),
        allowedSendDays: values.temporal.allowedSendDays,
        allowedSendWindowStartLocal: values.temporal.allowedSendWindowStartLocal || undefined,
        allowedSendWindowEndLocal: values.temporal.allowedSendWindowEndLocal || undefined,
        campaignFreezeDefaultDays: readOptionalInt(values.campaignFreezeDefaultDays),
        campaignFreezeDefaultMinSent: readOptionalInt(values.campaignFreezeDefaultMinSent),
        maxNewContactsPerDay: readOptionalInt(values.maxNewContactsPerDay),
        maxTouchesPerContact: readOptionalInt(values.maxTouchesPerContact),
        maxActiveThreads: readOptionalInt(values.maxActiveThreads),
        maxContactsPerAccountWindow: readOptionalInt(values.maxContactsPerAccountWindow),
        cooldownDaysNoReply: readOptionalInt(values.cooldownDaysNoReply),
        cooldownDaysClosedLost: readOptionalInt(values.cooldownDaysClosedLost),
        cooldownDaysDisqualified: readOptionalInt(values.cooldownDaysDisqualified),
        manualReviewThreshold: readOptionalFloat(values.manualReviewThreshold)
      };

      const result =
        mode === "create"
          ? await profilesApi.create(payload)
          : await profilesApi.update(asString(initial?.id, ""), payload);

      setNotice(mode === "create" ? `Client profile created: ${asString(result.id)}` : `Client profile updated: ${asString(result.id)}`);
      setEvidence(getMutationEvidence(result));
      onSuccess?.(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${mode} client profile`);
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
      <MutationStatus error={error} notice={notice} evidence={evidence} />

      {!forcedClientId ? (
        <label>
          Client
          <select
            value={values.clientId}
            onChange={(e) => setValues((prev) => ({ ...prev, clientId: e.target.value }))}
            required
            disabled={submitting || loadingClients || mode === "edit"}
          >
            <option value="">Select client</option>
            {clients.map((client, index) => (
              <option key={asString(client.id, `client-${index}`)} value={asString(client.id, "")}>
                {asString(client.displayName)} ({asString(client.status, "n/a")})
              </option>
            ))}
          </select>
        </label>
      ) : null}

      <label>
        Service geographies (comma-separated)
        <input value={values.serviceGeographies} onChange={(e) => setValues((prev) => ({ ...prev, serviceGeographies: e.target.value }))} disabled={submitting} />
      </label>
      <label>
        Excluded geographies (comma-separated)
        <input value={values.excludedGeographies} onChange={(e) => setValues((prev) => ({ ...prev, excludedGeographies: e.target.value }))} disabled={submitting} />
      </label>
      <label>
        Buyer role targets (comma-separated)
        <input value={values.buyerRoleTargets} onChange={(e) => setValues((prev) => ({ ...prev, buyerRoleTargets: e.target.value }))} disabled={submitting} />
      </label>
      <label>
        Reply SLA minutes
        <input type="number" min={1} value={values.replySlaMinutes} onChange={(e) => setValues((prev) => ({ ...prev, replySlaMinutes: e.target.value }))} disabled={submitting} />
      </label>

      <TemporalOutboundPolicyFields
        value={values.temporal}
        onChange={(temporal) => setValues((prev) => ({ ...prev, temporal }))}
        disabled={submitting}
        error={temporalError}
      />

      <label>
        Campaign freeze default days
        <input
          type="number"
          min={0}
          value={values.campaignFreezeDefaultDays}
          onChange={(e) => setValues((prev) => ({ ...prev, campaignFreezeDefaultDays: e.target.value }))}
          disabled={submitting}
        />
      </label>
      <label>
        Campaign freeze default min sent
        <input
          type="number"
          min={0}
          value={values.campaignFreezeDefaultMinSent}
          onChange={(e) => setValues((prev) => ({ ...prev, campaignFreezeDefaultMinSent: e.target.value }))}
          disabled={submitting}
        />
      </label>
      <label>
        Max new contacts/day
        <input
          type="number"
          min={1}
          value={values.maxNewContactsPerDay}
          onChange={(e) => setValues((prev) => ({ ...prev, maxNewContactsPerDay: e.target.value }))}
          disabled={submitting}
        />
      </label>
      <label>
        Max touches/contact
        <input
          type="number"
          min={1}
          value={values.maxTouchesPerContact}
          onChange={(e) => setValues((prev) => ({ ...prev, maxTouchesPerContact: e.target.value }))}
          disabled={submitting}
        />
      </label>
      <label>
        Max active threads
        <input
          type="number"
          min={1}
          value={values.maxActiveThreads}
          onChange={(e) => setValues((prev) => ({ ...prev, maxActiveThreads: e.target.value }))}
          disabled={submitting}
        />
      </label>
      <label>
        Max contacts/account window
        <input
          type="number"
          min={1}
          value={values.maxContactsPerAccountWindow}
          onChange={(e) => setValues((prev) => ({ ...prev, maxContactsPerAccountWindow: e.target.value }))}
          disabled={submitting}
        />
      </label>
      <label>
        Cooldown days (no reply)
        <input
          type="number"
          min={0}
          value={values.cooldownDaysNoReply}
          onChange={(e) => setValues((prev) => ({ ...prev, cooldownDaysNoReply: e.target.value }))}
          disabled={submitting}
        />
      </label>
      <label>
        Cooldown days (closed lost)
        <input
          type="number"
          min={0}
          value={values.cooldownDaysClosedLost}
          onChange={(e) => setValues((prev) => ({ ...prev, cooldownDaysClosedLost: e.target.value }))}
          disabled={submitting}
        />
      </label>
      <label>
        Cooldown days (disqualified)
        <input
          type="number"
          min={0}
          value={values.cooldownDaysDisqualified}
          onChange={(e) => setValues((prev) => ({ ...prev, cooldownDaysDisqualified: e.target.value }))}
          disabled={submitting}
        />
      </label>
      <label>
        Manual review threshold
        <input
          type="number"
          min={0}
          step="0.01"
          value={values.manualReviewThreshold}
          onChange={(e) => setValues((prev) => ({ ...prev, manualReviewThreshold: e.target.value }))}
          disabled={submitting}
        />
      </label>
      <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
        <input
          type="checkbox"
          checked={values.activeFlag}
          onChange={(e) => setValues((prev) => ({ ...prev, activeFlag: e.target.checked }))}
          disabled={submitting}
        />
        Set as active profile (activating one profile deactivates others for the same client)
      </label>

      <button type="submit" disabled={submitting || loadingClients || (!forcedClientId && !values.clientId)}>
        {submitting ? (mode === "create" ? "Creating…" : "Saving…") : mode === "create" ? "Create profile" : "Save profile"}
      </button>
    </form>
  );
}

