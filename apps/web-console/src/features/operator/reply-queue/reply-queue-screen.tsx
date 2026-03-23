"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useApi } from "@/providers/api-provider";
import { createThreadsApi, type ThreadQueueRecord } from "@/features/threads/api/threads-api";

type PriorityFilter = "ALL" | "URGENT" | "HIGH" | "NORMAL";
type AssignmentFilter = "ALL" | "ASSIGNED" | "UNASSIGNED";

const PRIORITY_RANK: Record<string, number> = {
  URGENT: 0,
  HIGH: 1,
  NORMAL: 2
};

function formatMs(ms: number): string {
  const mins = Math.floor(Math.abs(ms) / 60_000);
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  const prefix = ms < 0 ? "OVERDUE " : "";
  return `${prefix}${hours}h ${remMins}m`;
}

export function ReplyQueueScreen() {
  const api = useApi();
  const threadsApi = useMemo(() => createThreadsApi(api), [api]);

  const [rows, setRows] = useState<ThreadQueueRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [priority, setPriority] = useState<PriorityFilter>("ALL");
  const [assignment, setAssignment] = useState<AssignmentFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await threadsApi.listQueue();
      setRows(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load reply queue");
    } finally {
      setLoading(false);
    }
  }, [threadsApi]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    return rows
      .filter((row) => {
        if (priority !== "ALL" && row.reply.priorityLevel !== priority) return false;
        if (assignment === "ASSIGNED" && !row.thread.assignedOperatorId) return false;
        if (assignment === "UNASSIGNED" && row.thread.assignedOperatorId) return false;
        if (statusFilter !== "ALL" && row.thread.replySlaStatus !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const pa = PRIORITY_RANK[a.reply.priorityLevel ?? "NORMAL"] ?? 3;
        const pb = PRIORITY_RANK[b.reply.priorityLevel ?? "NORMAL"] ?? 3;
        if (pa !== pb) return pa - pb;
        return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
      });
  }, [rows, priority, assignment, statusFilter]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>Reply SLA Queue</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>Live operator queue sorted by priority then due time.</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </header>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <label>
          Priority{" "}
          <select value={priority} onChange={(e) => setPriority(e.target.value as PriorityFilter)}>
            <option value="ALL">All</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="NORMAL">Normal</option>
          </select>
        </label>
        <label>
          Assignment{" "}
          <select value={assignment} onChange={(e) => setAssignment(e.target.value as AssignmentFilter)}>
            <option value="ALL">All</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="UNASSIGNED">Unassigned</option>
          </select>
        </label>
        <label>
          SLA status{" "}
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All</option>
            <option value="UNDER_SLA">UNDER_SLA</option>
            <option value="NEARING_BREACH">NEARING_BREACH</option>
            <option value="BREACHED">BREACHED</option>
          </select>
        </label>
      </div>

      {loading ? <p>Loading queue…</p> : null}
      {error ? (
        <div style={{ border: "1px solid #fecaca", borderRadius: 8, padding: 10, background: "#fef2f2" }}>
          <p style={{ marginTop: 0 }}>Failed to load queue: {error}</p>
          <button type="button" onClick={() => void load()}>
            Retry
          </button>
        </div>
      ) : null}
      {!loading && !error && filtered.length === 0 ? <p>No queue items for selected filters.</p> : null}

      {!loading && !error && filtered.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 8 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 980 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Priority</th>
                <th style={{ textAlign: "left", padding: 8 }}>Due</th>
                <th style={{ textAlign: "left", padding: 8 }}>SLA</th>
                <th style={{ textAlign: "left", padding: 8 }}>Contact</th>
                <th style={{ textAlign: "left", padding: 8 }}>Account</th>
                <th style={{ textAlign: "left", padding: 8 }}>Classification</th>
                <th style={{ textAlign: "left", padding: 8 }}>Assigned</th>
                <th style={{ textAlign: "left", padding: 8 }}>Evidence IDs</th>
                <th style={{ textAlign: "left", padding: 8 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => {
                const contactName = [row.thread.contact?.firstName, row.thread.contact?.lastName]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <tr key={row.id} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>{row.reply.priorityLevel ?? "NORMAL"}</td>
                    <td style={{ padding: 8 }}>
                      <div>{new Date(row.dueAt).toLocaleString()}</div>
                      <small>{formatMs(row.msRemaining)}</small>
                    </td>
                    <td style={{ padding: 8 }}>{row.thread.replySlaStatus ?? "UNDER_SLA"}</td>
                    <td style={{ padding: 8 }}>
                      <div>{contactName || "(no name)"}</div>
                      <small>{row.thread.contact?.email}</small>
                    </td>
                    <td style={{ padding: 8 }}>{row.thread.account?.accountName ?? "—"}</td>
                    <td style={{ padding: 8 }}>{row.reply.replyClassification ?? "—"}</td>
                    <td style={{ padding: 8 }}>{row.thread.assignedOperatorId ?? "Unassigned"}</td>
                    <td style={{ padding: 8 }}>
                      <div>queue:{row.id}</div>
                      <div>reply:{row.replyId}</div>
                      <div>thread:{row.threadId}</div>
                    </td>
                    <td style={{ padding: 8 }}>
                      <Link href={`/operator/threads/${row.threadId}`}>Open thread</Link>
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

