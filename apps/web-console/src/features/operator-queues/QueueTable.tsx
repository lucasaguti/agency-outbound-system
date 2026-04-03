"use client";

import Link from "next/link";
import { QueueRowUrgencyBadge } from "@/features/operator-queues/QueueRowUrgencyBadge";
import type { OperatorQueueRow } from "@/features/operator-queues/queue-view-model";
import { formatRemaining } from "@/features/operator-queues/queue-utils";

export function QueueTable({
  rows,
  queueName,
  savedView,
  emptyLabel
}: {
  rows: OperatorQueueRow[];
  queueName: string;
  savedView: string;
  emptyLabel: string;
}) {
  if (rows.length === 0) {
    return <p style={{ margin: 0, color: "#4b5563" }}>{emptyLabel}</p>;
  }

  return (
    <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 8 }}>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1200 }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left", padding: 8 }}>Urgency</th>
            <th style={{ textAlign: "left", padding: 8 }}>Due / age</th>
            <th style={{ textAlign: "left", padding: 8 }}>Thread / contact</th>
            <th style={{ textAlign: "left", padding: 8 }}>Account</th>
            <th style={{ textAlign: "left", padding: 8 }}>Campaign</th>
            <th style={{ textAlign: "left", padding: 8 }}>Owner</th>
            <th style={{ textAlign: "left", padding: 8 }}>SLA</th>
            <th style={{ textAlign: "left", padding: 8 }}>Recommended action</th>
            <th style={{ textAlign: "left", padding: 8 }}>Open</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.id} style={{ borderTop: "1px solid #f3f4f6" }}>
              <td style={{ padding: 8 }}>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <QueueRowUrgencyBadge msRemaining={row.msRemaining} priority={row.priority} />
                  <small>{row.priority}</small>
                </div>
              </td>
              <td style={{ padding: 8 }}>
                <div>{new Date(row.dueAt).toLocaleString()}</div>
                <small>{formatRemaining(row.msRemaining)}</small>
              </td>
              <td style={{ padding: 8 }}>
                <div>{row.contactLabel}</div>
                <small>{row.contactEmail}</small>
              </td>
              <td style={{ padding: 8 }}>{row.accountLabel}</td>
              <td style={{ padding: 8 }}>{row.campaignLabel}</td>
              <td style={{ padding: 8 }}>{row.owner}</td>
              <td style={{ padding: 8 }}>{row.slaStatus}</td>
              <td style={{ padding: 8 }}>
                <small>{row.recommendation}</small>
              </td>
              <td style={{ padding: 8 }}>
                <Link
                  href={`/operator/threads/${encodeURIComponent(row.threadId)}?queue=${encodeURIComponent(queueName)}&view=${encodeURIComponent(savedView)}&index=${index}`}
                >
                  Open thread
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

