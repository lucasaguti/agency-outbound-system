"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createClientsApi } from "../clients/api/clients-api";
import { createClientProfilesApi } from "./api/client-profiles-api";

type ProfileRow = Record<string, unknown>;

function policySummary(row: ProfileRow): string {
  const days = Array.isArray(row.allowedSendDays)
    ? row.allowedSendDays.filter((item): item is string => typeof item === "string")
    : [];
  const start = asString(row.allowedSendWindowStartLocal, "—");
  const end = asString(row.allowedSendWindowEndLocal, "—");
  return `${days.length > 0 ? days.join(", ") : "No days"} · ${start}–${end}`;
}

export function ClientProfilesListScreen() {
  const api = useApi();
  const clientsApi = useMemo(() => createClientsApi(api), [api]);
  const profilesApi = useMemo(() => createClientProfilesApi(api), [api]);

  const [clients, setClients] = useState<Array<Record<string, unknown>>>([]);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [rows, setRows] = useState<ProfileRow[]>([]);
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<"" | "active" | "inactive">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      const active = Boolean(row.activeFlag);
      if (activeFilter === "active" && !active) return false;
      if (activeFilter === "inactive" && active) return false;

      if (!q) return true;
      const haystack = [
        asString(row.id, ""),
        asString(row.clientId, ""),
        asString(row.updatedAt, ""),
        policySummary(row)
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [activeFilter, query, rows]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const clientRows = await clientsApi.list({ includeInactive: true });
      setClients(clientRows);

      const nextClientId = selectedClientId || asString(clientRows[0]?.id, "");
      setSelectedClientId(nextClientId);

      if (nextClientId) {
        setRows(await profilesApi.listByClient(nextClientId));
      } else {
        setRows([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load client profiles");
    } finally {
      setLoading(false);
    }
  }, [clientsApi, profilesApi, selectedClientId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onClientChange(nextClientId: string) {
    setSelectedClientId(nextClientId);
    setLoading(true);
    setError(null);
    try {
      setRows(nextClientId ? await profilesApi.listByClient(nextClientId) : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load client profiles");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <div>
          <h1 style={{ margin: 0 }}>Client profiles</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>Dedicated profile management with temporal outbound policy visibility.</p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Link href={selectedClientId ? `/admin/client-profiles/new?clientId=${encodeURIComponent(selectedClientId)}` : "/admin/client-profiles/new"}>
            New profile
          </Link>
          <button type="button" onClick={() => void load()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      <label>
        Client
        <br />
        <select value={selectedClientId} onChange={(e) => void onClientChange(e.target.value)}>
          <option value="">Select client</option>
          {clients.map((client, index) => (
            <option key={asString(client.id, `client-${index}`)} value={asString(client.id, "")}>
              {asString(client.displayName)} ({asString(client.status, "n/a")})
            </option>
          ))}
        </select>
      </label>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <label>
          Search
          <br />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="profile id, policy, updated" />
        </label>
        <label>
          Active filter
          <br />
          <select value={activeFilter} onChange={(e) => setActiveFilter(e.target.value as "" | "active" | "inactive")}>
            <option value="">All</option>
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
          </select>
        </label>
      </div>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading profiles…</p> : null}
      {!loading && rows.length === 0 ? <p>No profiles for this client.</p> : null}
      {!loading && rows.length > 0 && filteredRows.length === 0 ? <p>No profiles match the current filters.</p> : null}

      {!loading && filteredRows.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 920 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Profile</th>
                <th style={{ textAlign: "left", padding: 8 }}>Client</th>
                <th style={{ textAlign: "left", padding: 8 }}>Active</th>
                <th style={{ textAlign: "left", padding: 8 }}>Temporal policy</th>
                <th style={{ textAlign: "left", padding: 8 }}>Updated</th>
                <th style={{ textAlign: "left", padding: 8 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row, index) => (
                <tr key={asString(row.id, `profile-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                  <td style={{ padding: 8 }}>{asString(row.id)}</td>
                  <td style={{ padding: 8 }}>{asString(row.clientId)}</td>
                  <td style={{ padding: 8 }}>{String(Boolean(row.activeFlag))}</td>
                  <td style={{ padding: 8 }}>{policySummary(row)}</td>
                  <td style={{ padding: 8 }}>{asString(row.updatedAt, "n/a")}</td>
                  <td style={{ padding: 8 }}>
                    <div style={{ display: "grid", gap: 4 }}>
                      <Link href={`/admin/client-profiles/${encodeURIComponent(asString(row.id, ""))}`}>View</Link>
                      <Link href={`/admin/client-profiles/${encodeURIComponent(asString(row.id, ""))}/edit`}>Edit</Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

