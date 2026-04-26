"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asObject, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { useSession } from "@/providers/session-provider";
import { createClientsApi, type ClientRecord } from "./api/clients-api";
import { inferOnboardingState, OnboardingStateBadge, type OnboardingState } from "./client-readiness-badges";

const ONBOARDING_FILTERS: Array<"" | OnboardingState> = ["", "NOT_STARTED", "IN_PROGRESS", "BLOCKED", "READY", "LIVE"];
const STATUS_FILTERS = ["", "ONBOARDING", "ACTIVE", "PAUSED", "INACTIVE"];

export function ClientsListScreen() {
  const api = useApi();
  const { session } = useSession();
  const clientsApi = useMemo(() => createClientsApi(api), [api]);
  const ownershipAccountType = session?.ownershipAccountType;
  const isBusinessOwnership = ownershipAccountType === "BUSINESS";

  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [onboardingFilter, setOnboardingFilter] = useState<"" | OnboardingState>("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setClients(await clientsApi.list({ includeInactive: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load clients");
    } finally {
      setLoading(false);
    }
  }, [clientsApi]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return asArray(clients).filter((item) => {
      const state = inferOnboardingState(item);
      const status = asString(item.status, "");
      const searchable = [asString(item.displayName, ""), asString(item.legalName, ""), asString(item.id, "")]
        .join(" ")
        .toLowerCase();

      if (needle && !searchable.includes(needle)) return false;
      if (statusFilter && status !== statusFilter) return false;
      if (onboardingFilter && state !== onboardingFilter) return false;
      return true;
    });
  }, [clients, onboardingFilter, q, statusFilter]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>Clients</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>
            {isBusinessOwnership
              ? "Business lanes do not require client-layer onboarding. Client records remain available for agency workflows only."
              : "Catalog/config entry-point for onboarding and dependency readiness."}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {!isBusinessOwnership ? <Link href="/admin/clients/new">New client</Link> : null}
          <button type="button" onClick={() => void load()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      {isBusinessOwnership ? (
        <article style={{ border: "1px solid #fde68a", background: "#fffbeb", borderRadius: 10, padding: 10 }}>
          <strong>Agency-only surface</strong>
          <small style={{ display: "block", marginTop: 4 }}>
            Client management is retained for agency contexts. Business campaign workflows should use campaign launch surfaces without client-layer dependency.
          </small>
        </article>
      ) : null}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <label>
          Search
          <br />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="name / id" />
        </label>
        <label>
          Client status
          <br />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All</option>
            {STATUS_FILTERS.filter(Boolean).map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
        <label>
          Onboarding state
          <br />
          <select value={onboardingFilter} onChange={(e) => setOnboardingFilter(e.target.value as "" | OnboardingState)}>
            <option value="">All</option>
            {ONBOARDING_FILTERS.filter(Boolean).map((state) => (
              <option key={state} value={state}>
                {state}
              </option>
            ))}
          </select>
        </label>
      </div>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading clients…</p> : null}
      {!loading && filtered.length === 0 ? <p>No clients match the current filters.</p> : null}

      {!loading && filtered.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1100 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Client</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Onboarding</th>
                <th style={{ textAlign: "left", padding: 8 }}>Profile</th>
                <th style={{ textAlign: "left", padding: 8 }}>Identities</th>
                <th style={{ textAlign: "left", padding: 8 }}>Campaigns</th>
                <th style={{ textAlign: "left", padding: 8 }}>Updated</th>
                <th style={{ textAlign: "left", padding: 8 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row, index) => {
                const counts = asObject(row._count);
                const onboarding = inferOnboardingState(row);
                return (
                  <tr key={asString(row.id, `client-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>
                      <div>
                        <Link href={`/admin/clients/${asString(row.id, "")}`}>{asString(row.displayName)}</Link>
                      </div>
                      <small>{asString(row.legalName)}</small>
                    </td>
                    <td style={{ padding: 8 }}>{asString(row.status)}</td>
                    <td style={{ padding: 8 }}>
                      <OnboardingStateBadge state={onboarding} />
                    </td>
                    <td style={{ padding: 8 }}>{String(counts.profiles ?? 0)}</td>
                    <td style={{ padding: 8 }}>{String(counts.sendingIdentities ?? 0)}</td>
                    <td style={{ padding: 8 }}>{String(counts.campaigns ?? 0)}</td>
                    <td style={{ padding: 8 }}>{asString(row.updatedAt, "n/a")}</td>
                    <td style={{ padding: 8 }}>
                      <div style={{ display: "grid", gap: 4 }}>
                        <Link href={`/admin/clients/${asString(row.id, "")}`}>View</Link>
                        <Link href={`/admin/clients/${asString(row.id, "")}/edit`}>Edit</Link>
                        <Link href={`/admin/clients/${asString(row.id, "")}/onboarding`}>Continue onboarding</Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

