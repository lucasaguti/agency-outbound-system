"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createTemplatesApi } from "./api/templates-api";

type TemplateRow = Record<string, unknown>;

export function TemplatesListScreen() {
  const api = useApi();
  const templatesApi = useMemo(() => createTemplatesApi(api), [api]);

  const [rows, setRows] = useState<TemplateRow[]>([]);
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
      const haystack = [
        asString(row.id, ""),
        asString(row.templateName, ""),
        asString(row.templateType, ""),
        asString(row.playbookId, ""),
        status
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [query, rows, statusFilter]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await templatesApi.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load templates");
    } finally {
      setLoading(false);
    }
  }, [templatesApi]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <div>
          <h1 style={{ margin: 0 }}>Templates</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>First-class admin catalog surface for template lifecycle management.</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/admin/templates/new">New template</Link>
          <button type="button" onClick={() => void load()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <label>
          Search
          <br />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="name, type, id" />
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
      {loading ? <p>Loading templates…</p> : null}
      {!loading && rows.length === 0 ? <p>No templates found.</p> : null}
      {!loading && rows.length > 0 && filtered.length === 0 ? <p>No templates match current filters.</p> : null}

      {!loading && filtered.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 980 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Template</th>
                <th style={{ textAlign: "left", padding: 8 }}>Type</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Playbook</th>
                <th style={{ textAlign: "left", padding: 8 }}>Updated</th>
                <th style={{ textAlign: "left", padding: 8 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row, index) => (
                <tr key={asString(row.id, `template-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                  <td style={{ padding: 8 }}>{asString(row.templateName, asString(row.id, "n/a"))}</td>
                  <td style={{ padding: 8 }}>{asString(row.templateType, "n/a")}</td>
                  <td style={{ padding: 8 }}>{asString(row.status, "n/a")}</td>
                  <td style={{ padding: 8 }}>{asString(row.playbookId, "n/a")}</td>
                  <td style={{ padding: 8 }}>{asString(row.updatedAt, "n/a")}</td>
                  <td style={{ padding: 8 }}>
                    <div style={{ display: "grid", gap: 4 }}>
                      <Link href={`/admin/templates/${encodeURIComponent(asString(row.id, ""))}`}>View</Link>
                      <Link href={`/admin/templates/${encodeURIComponent(asString(row.id, ""))}/edit`}>Edit</Link>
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

