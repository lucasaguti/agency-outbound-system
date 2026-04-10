"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { createClientsApi } from "@/features/admin/clients/api/clients-api";
import { asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import type { SendingIdentityMutationInput } from "../api/create-sending-identities-api";

type SendingIdentityRecord = Record<string, unknown>;

type FormValues = {
  clientId: string;
  domainType: SendingIdentityMutationInput["domainType"];
  domainName: string;
  fromName: string;
  fromEmail: string;
  provider: string;
  status: Exclude<SendingIdentityMutationInput["status"], undefined>;
  spfStatus: boolean;
  dkimStatus: boolean;
  dmarcStatus: boolean;
  unsubscribeMode: string;
  complaintThreshold: string;
  bounceThreshold: string;
  dailySafeSendCap: string;
  warmupState: Exclude<SendingIdentityMutationInput["warmupState"], undefined>;
  reputationStatus: Exclude<SendingIdentityMutationInput["reputationStatus"], undefined>;
};

const DOMAIN_TYPES: SendingIdentityMutationInput["domainType"][] = ["SENDING_SUBDOMAIN", "REPLY_PARSE_SUBDOMAIN"];
const STATUSES: Exclude<SendingIdentityMutationInput["status"], undefined>[] = [
  "PROVISIONING",
  "AUTHENTICATED",
  "WARMING",
  "ACTIVE",
  "PAUSED",
  "FAILED"
];
const WARMUP_STATES: Exclude<SendingIdentityMutationInput["warmupState"], undefined>[] = ["NOT_STARTED", "WARMING", "WARMED"];
const REPUTATION_STATUSES: Exclude<SendingIdentityMutationInput["reputationStatus"], undefined>[] = ["NORMAL", "WARNING", "CRITICAL"];

function toValues(record?: SendingIdentityRecord | null): FormValues {
  return {
    clientId: asString(record?.clientId, ""),
    domainType: (asString(record?.domainType, "SENDING_SUBDOMAIN") as SendingIdentityMutationInput["domainType"]) ?? "SENDING_SUBDOMAIN",
    domainName: asString(record?.domainName, ""),
    fromName: asString(record?.fromName, ""),
    fromEmail: asString(record?.fromEmail, ""),
    provider: asString(record?.provider, "sendgrid"),
    status:
      (asString(record?.status, "PROVISIONING") as Exclude<SendingIdentityMutationInput["status"], undefined>) ??
      "PROVISIONING",
    spfStatus: Boolean(record?.spfStatus),
    dkimStatus: Boolean(record?.dkimStatus),
    dmarcStatus: Boolean(record?.dmarcStatus),
    unsubscribeMode: asString(record?.unsubscribeMode, ""),
    complaintThreshold: typeof record?.complaintThreshold === "number" ? String(record.complaintThreshold) : "",
    bounceThreshold: typeof record?.bounceThreshold === "number" ? String(record.bounceThreshold) : "",
    dailySafeSendCap: typeof record?.dailySafeSendCap === "number" ? String(record.dailySafeSendCap) : "",
    warmupState:
      (asString(record?.warmupState, "NOT_STARTED") as Exclude<SendingIdentityMutationInput["warmupState"], undefined>) ??
      "NOT_STARTED",
    reputationStatus:
      (asString(record?.reputationStatus, "NORMAL") as Exclude<SendingIdentityMutationInput["reputationStatus"], undefined>) ??
      "NORMAL"
  };
}

export function SendingIdentityForm({
  mode,
  initial,
  submitting,
  onSubmit
}: {
  mode: "create" | "edit";
  initial?: SendingIdentityRecord | null;
  submitting: boolean;
  onSubmit: (payload: SendingIdentityMutationInput) => Promise<void> | void;
}) {
  const api = useApi();
  const clientsApi = useMemo(() => createClientsApi(api), [api]);
  const [values, setValues] = useState<FormValues>(() => toValues(initial));
  const [clients, setClients] = useState<Record<string, unknown>[]>([]);
  const [clientsError, setClientsError] = useState<string | null>(null);

  useEffect(() => {
    setValues(toValues(initial));
  }, [initial]);

  useEffect(() => {
    let active = true;
    async function loadClients() {
      try {
        const rows = await clientsApi.list();
        if (!active) return;
        setClients(rows);
      } catch (error) {
        if (!active) return;
        setClientsError(error instanceof Error ? error.message : "Client list unavailable");
      }
    }
    void loadClients();
    return () => {
      active = false;
    };
  }, [clientsApi]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const payload: SendingIdentityMutationInput = {
      clientId: values.clientId,
      domainType: values.domainType,
      domainName: values.domainName,
      fromName: values.fromName,
      fromEmail: values.fromEmail,
      provider: values.provider,
      status: values.status,
      spfStatus: values.spfStatus,
      dkimStatus: values.dkimStatus,
      dmarcStatus: values.dmarcStatus,
      unsubscribeMode: values.unsubscribeMode || undefined,
      complaintThreshold: values.complaintThreshold.trim() ? Number(values.complaintThreshold) : undefined,
      bounceThreshold: values.bounceThreshold.trim() ? Number(values.bounceThreshold) : undefined,
      dailySafeSendCap: values.dailySafeSendCap.trim() ? Number(values.dailySafeSendCap) : undefined,
      warmupState: values.warmupState,
      reputationStatus: values.reputationStatus
    };
    await onSubmit(payload);
  }

  return (
    <form onSubmit={handleSubmit} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
      <p style={{ marginTop: 0, marginBottom: 6, color: "#4b5563" }}>
        DNS provisioning fields are intentionally excluded in this step. Use Set up DNS entrypoints for next-step setup surfaces.
      </p>

      <label>
        Client
        {clientsError ? (
          <>
            <div style={{ marginTop: 4, color: "#b45309" }}>Client list unavailable ({clientsError}). Enter client ID manually.</div>
            <input
              value={values.clientId}
              onChange={(e) => setValues((p) => ({ ...p, clientId: e.target.value }))}
              required
              disabled={submitting}
              placeholder="clientId"
            />
          </>
        ) : (
          <select
            value={values.clientId}
            onChange={(e) => setValues((p) => ({ ...p, clientId: e.target.value }))}
            required
            disabled={submitting}
          >
            <option value="">Select client…</option>
            {clients.map((client) => {
              const id = asString(client.id, "");
              if (!id) return null;
              return (
                <option key={id} value={id}>
                  {asString(client.displayName, id)} ({id})
                </option>
              );
            })}
          </select>
        )}
      </label>

      <label>
        Domain type
        <select value={values.domainType} onChange={(e) => setValues((p) => ({ ...p, domainType: e.target.value as FormValues["domainType"] }))} disabled={submitting}>
          {DOMAIN_TYPES.map((entry) => (
            <option key={entry} value={entry}>
              {entry}
            </option>
          ))}
        </select>
      </label>

      <label>
        Sending domain
        <input value={values.domainName} onChange={(e) => setValues((p) => ({ ...p, domainName: e.target.value }))} required disabled={submitting} />
      </label>

      <label>
        From name
        <input value={values.fromName} onChange={(e) => setValues((p) => ({ ...p, fromName: e.target.value }))} required disabled={submitting} />
      </label>

      <label>
        From email
        <input type="email" value={values.fromEmail} onChange={(e) => setValues((p) => ({ ...p, fromEmail: e.target.value }))} required disabled={submitting} />
      </label>

      <label>
        Provider
        <input value={values.provider} onChange={(e) => setValues((p) => ({ ...p, provider: e.target.value }))} required disabled={submitting} />
      </label>

      <label>
        Lifecycle status
        <select value={values.status} onChange={(e) => setValues((p) => ({ ...p, status: e.target.value as FormValues["status"] }))} disabled={submitting}>
          {STATUSES.map((entry) => (
            <option key={entry} value={entry}>
              {entry}
            </option>
          ))}
        </select>
      </label>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <label>
          <input type="checkbox" checked={values.spfStatus} onChange={(e) => setValues((p) => ({ ...p, spfStatus: e.target.checked }))} disabled={submitting} /> SPF
        </label>
        <label>
          <input type="checkbox" checked={values.dkimStatus} onChange={(e) => setValues((p) => ({ ...p, dkimStatus: e.target.checked }))} disabled={submitting} /> DKIM
        </label>
        <label>
          <input type="checkbox" checked={values.dmarcStatus} onChange={(e) => setValues((p) => ({ ...p, dmarcStatus: e.target.checked }))} disabled={submitting} /> DMARC
        </label>
      </div>

      <label>
        Unsubscribe mode
        <input value={values.unsubscribeMode} onChange={(e) => setValues((p) => ({ ...p, unsubscribeMode: e.target.value }))} disabled={submitting} />
      </label>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
        <label>
          Complaint threshold
          <input
            type="number"
            min={0}
            max={1}
            step={0.01}
            value={values.complaintThreshold}
            onChange={(e) => setValues((p) => ({ ...p, complaintThreshold: e.target.value }))}
            disabled={submitting}
          />
        </label>
        <label>
          Bounce threshold
          <input
            type="number"
            min={0}
            max={1}
            step={0.01}
            value={values.bounceThreshold}
            onChange={(e) => setValues((p) => ({ ...p, bounceThreshold: e.target.value }))}
            disabled={submitting}
          />
        </label>
        <label>
          Daily safe send cap
          <input
            type="number"
            min={1}
            value={values.dailySafeSendCap}
            onChange={(e) => setValues((p) => ({ ...p, dailySafeSendCap: e.target.value }))}
            disabled={submitting}
          />
        </label>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <label>
          Warmup state
          <select value={values.warmupState} onChange={(e) => setValues((p) => ({ ...p, warmupState: e.target.value as FormValues["warmupState"] }))} disabled={submitting}>
            {WARMUP_STATES.map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </select>
        </label>
        <label>
          Reputation status
          <select
            value={values.reputationStatus}
            onChange={(e) => setValues((p) => ({ ...p, reputationStatus: e.target.value as FormValues["reputationStatus"] }))}
            disabled={submitting}
          >
            {REPUTATION_STATUSES.map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </select>
        </label>
      </div>

      <button type="submit" disabled={submitting}>{submitting ? (mode === "create" ? "Creating…" : "Saving…") : mode === "create" ? "Create identity" : "Save identity"}</button>
    </form>
  );
}

