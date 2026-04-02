"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createSequencePresetsApi } from "./api/sequence-presets-api";

type PresetRow = Record<string, unknown>;

export function SequencePresetsListScreen() {
  const api = useApi();
  const presetsApi = useMemo(() => createSequencePresetsApi(api), [api]);

  const [rows, setRows] = useState<PresetRow[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      const status = asString(row.status, "");
      if (statusFilter && status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [asString(row.id, ""), asString(row.name, ""), asString(row.playbookId, ""), asString(row.stepCount, ""), status]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [query, rows, statusFilter]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await presetsApi.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sequence presets");
    } finally {
      setLoading(false);
    }
  }, [presetsApi]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <div>
          <h1 style={{ margin: 0 }}>Sequence presets</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>First-class admin catalog surface for reusable sequence lifecycle management.</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/admin/sequence-presets/new">New sequence preset</Link>
          <button type="button" onClick={() => void load()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <label>
          Search
          <br />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="name, id, playbook" />
        </label>
        <label>
          Status
          <br />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All</option>
            <option value="DRAFT">DRAFT</option>
            <option value="APPROVED">APPROVED</option>
            <option value="ARCHIVED">ARCHIVED</option>
          </select>
        </label>
      </div>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading sequence presets…</p> : null}
      {!loading && rows.length === 0 ? <p>No sequence presets found.</p> : null}
      {!loading && rows.length > 0 && filtered.length === 0 ? <p>No sequence presets match current filters.</p> : null}

      {!loading && filtered.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 980 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Preset</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Step count</th>
                <th style={{ textAlign: "left", padding: 8 }}>Playbook</th>
                <th style={{ textAlign: "left", padding: 8 }}>Updated</th>
                <th style={{ textAlign: "left", padding: 8 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row, index) => (
                <tr key={asString(row.id, `preset-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                  <td style={{ padding: 8 }}>{asString(row.name, asString(row.id, "n/a"))}</td>
                  <td style={{ padding: 8 }}>{asString(row.status, "n/a")}</td>
                  <td style={{ padding: 8 }}>{asString(row.stepCount, "n/a")}</td>
                  <td style={{ padding: 8 }}>{asString(row.playbookId, "n/a")}</td>
                  <td style={{ padding: 8 }}>{asString(row.updatedAt, "n/a")}</td>
                  <td style={{ padding: 8 }}>
                    <div style={{ display: "grid", gap: 4 }}>
                      <Link href={`/admin/sequence-presets/${encodeURIComponent(asString(row.id, ""))}`}>View</Link>
                      <Link href={`/admin/sequence-presets/${encodeURIComponent(asString(row.id, ""))}/edit`}>Edit</Link>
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

