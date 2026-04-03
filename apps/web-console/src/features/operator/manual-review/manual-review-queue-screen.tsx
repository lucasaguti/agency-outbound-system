"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { QueueFilterBar } from "@/features/operator-queues/QueueFilterBar";
import { QueuePageHeader } from "@/features/operator-queues/QueuePageHeader";
import { QueueSummaryStrip } from "@/features/operator-queues/QueueSummaryStrip";
import { QueueTable } from "@/features/operator-queues/QueueTable";
import {
  applySavedView,
  normalizeQueueRows,
  type OperatorQueueRow,
  type OperatorQueueSavedView
} from "@/features/operator-queues/queue-view-model";
import { createThreadsApi } from "@/features/threads/api/threads-api";
import { useApi } from "@/providers/api-provider";
import { useSession } from "@/providers/session-provider";

type PriorityFilter = "ALL" | "URGENT" | "HIGH" | "NORMAL";
type AssignmentFilter = "ALL" | "ASSIGNED" | "UNASSIGNED";

const PRIORITY_RANK: Record<string, number> = {
  URGENT: 0,
  HIGH: 1,
  NORMAL: 2
};

function isManualReview(row: OperatorQueueRow): boolean {
  return row.takeoverStatus === "PENDING" || row.classification === "UNKNOWN";
}

export function ManualReviewQueueScreen() {
  const { session } = useSession();
  const api = useApi();
  const threadsApi = useMemo(() => createThreadsApi(api), [api]);

  const [rows, setRows] = useState<OperatorQueueRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedView, setSavedView] = useState<OperatorQueueSavedView>("UNASSIGNED");
  const [priority, setPriority] = useState<PriorityFilter>("ALL");
  const [assignment, setAssignment] = useState<AssignmentFilter>("ALL");
  const [slaStatus, setSlaStatus] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await threadsApi.listQueue();
      setRows(normalizeQueueRows(next).filter(isManualReview));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load manual review queue");
    } finally {
      setLoading(false);
    }
  }, [threadsApi]);

  useEffect(() => {
    void load();
  }, [load]);

  const currentOperatorId = session?.sub ?? null;

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return applySavedView(rows, savedView, currentOperatorId)
      .filter((row) => {
        if (priority !== "ALL" && row.priority !== priority) return false;
        if (assignment === "ASSIGNED" && row.owner === "Unassigned") return false;
        if (assignment === "UNASSIGNED" && row.owner !== "Unassigned") return false;
        if (slaStatus !== "ALL" && row.slaStatus !== slaStatus) return false;
        if (query && ![row.contactLabel, row.contactEmail, row.accountLabel, row.campaignLabel, row.threadId].join(" ").toLowerCase().includes(query)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.msRemaining <= 0 && b.msRemaining > 0) return -1;
        if (a.msRemaining > 0 && b.msRemaining <= 0) return 1;
        const pa = PRIORITY_RANK[a.priority ?? "NORMAL"] ?? 3;
        const pb = PRIORITY_RANK[b.priority ?? "NORMAL"] ?? 3;
        if (pa !== pb) return pa - pb;
        return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
      });
  }, [rows, savedView, currentOperatorId, priority, assignment, slaStatus, search]);

  const summary = useMemo(() => {
    const total = rows.length;
    const overdue = rows.filter((row) => row.msRemaining <= 0).length;
    const atRisk = rows.filter((row) => row.msRemaining > 0 && row.msRemaining <= 15 * 60_000).length;
    const unassigned = rows.filter((row) => row.owner === "Unassigned").length;
    return { total, overdue, atRisk, unassigned };
  }, [rows]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <QueuePageHeader
        title="Manual Review Queue"
        description="Replies needing operator classification/takeover review"
        count={filtered.length}
        action={
          <button type="button" onClick={() => void load()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        }
      />

      <QueueSummaryStrip total={summary.total} overdue={summary.overdue} atRisk={summary.atRisk} unassigned={summary.unassigned} />

      <QueueFilterBar
        savedView={savedView}
        onSavedViewChange={setSavedView}
        priority={priority}
        onPriorityChange={setPriority}
        assignment={assignment}
        onAssignmentChange={setAssignment}
        slaStatus={slaStatus}
        onSlaStatusChange={setSlaStatus}
        search={search}
        onSearchChange={setSearch}
        onApply={() => void load()}
        loading={loading}
      />

      {loading ? <p>Loading queue…</p> : null}
      {error ? (
        <div style={{ border: "1px solid #fecaca", borderRadius: 8, padding: 10, background: "#fef2f2" }}>
          <p style={{ marginTop: 0 }}>Failed to load queue: {error}</p>
          <button type="button" onClick={() => void load()}>
            Retry
          </button>
        </div>
      ) : null}

      {!loading && !error ? (
        <QueueTable rows={filtered} queueName="manual-review" savedView={savedView} emptyLabel="No manual-review queue items for selected filters." />
      ) : null}
    </section>
  );
}

