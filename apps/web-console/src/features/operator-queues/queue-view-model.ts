import type { ThreadQueueRecord } from "@/features/threads/api/threads-api";

export type OperatorQueueSavedView = "MINE" | "UNASSIGNED" | "OVERDUE" | "TODAY" | "HIGH_PRIORITY";

export type OperatorQueueRow = {
  id: string;
  threadId: string;
  queueId: string;
  dueAt: string;
  msRemaining: number;
  priority: string;
  slaStatus: string;
  threadStatus: string;
  owner: string;
  contactLabel: string;
  contactEmail: string;
  accountLabel: string;
  campaignLabel: string;
  recommendation: string;
  classification: string;
  takeoverStatus: string;
};

export function normalizeQueueRows(rows: ThreadQueueRecord[]): OperatorQueueRow[] {
  return rows.map((row) => ({
    id: row.id,
    threadId: row.threadId,
    queueId: row.id,
    dueAt: row.dueAt,
    msRemaining: row.msRemaining,
    priority: row.reply.priorityLevel ?? "NORMAL",
    slaStatus: row.thread.replySlaStatus ?? "UNDER_SLA",
    threadStatus: row.thread.threadStatus ?? "UNKNOWN",
    owner: row.thread.assignedOperatorId ?? "Unassigned",
    contactLabel: [row.thread.contact?.firstName, row.thread.contact?.lastName].filter(Boolean).join(" ") || "(no name)",
    contactEmail: row.thread.contact?.email ?? "",
    accountLabel: row.thread.account?.accountName ?? "—",
    campaignLabel: row.thread.campaign?.campaignName ?? "—",
    recommendation: row.msRemaining <= 0 ? "Respond now" : row.msRemaining <= 15 * 60_000 ? "Open and prepare response" : "Inspect thread",
    classification: row.reply.replyClassification ?? "—",
    takeoverStatus: row.reply.takeoverStatus ?? "UNKNOWN"
  }));
}

export function applySavedView(rows: OperatorQueueRow[], view: OperatorQueueSavedView, currentOperatorId?: string | null) {
  const now = Date.now();
  if (view === "MINE") return rows.filter((row) => currentOperatorId && row.owner === currentOperatorId);
  if (view === "UNASSIGNED") return rows.filter((row) => row.owner === "Unassigned");
  if (view === "OVERDUE") return rows.filter((row) => row.msRemaining <= 0);
  if (view === "TODAY") {
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);
    return rows.filter((row) => {
      const due = new Date(row.dueAt).getTime();
      return due >= now && due <= endOfDay.getTime();
    });
  }
  if (view === "HIGH_PRIORITY") return rows.filter((row) => row.priority === "URGENT" || row.priority === "HIGH");
  return rows;
}

