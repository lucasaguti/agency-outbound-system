"use client";

import Link from "next/link";
import type { DashboardQuickAction } from "@/components/dashboard/dashboard-types";

function actionTone(tone: DashboardQuickAction["tone"]) {
  if (tone === "warn") return { border: "#fde68a", bg: "#fffbeb", color: "#92400e" };
  if (tone === "degraded") return { border: "#fdba74", bg: "#fff7ed", color: "#9a3412" };
  if (tone === "down") return { border: "#fecaca", bg: "#fef2f2", color: "#991b1b" };
  if (tone === "ok") return { border: "#bbf7d0", bg: "#f0fdf4", color: "#166534" };
  return { border: "#e5e7eb", bg: "#ffffff", color: "#111827" };
}

export function QuickActionBar({ actions }: { actions: DashboardQuickAction[] }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {actions.map((action) => {
        const tone = actionTone(action.tone);
        return (
          <Link
            key={action.id}
            href={action.href}
            style={{
              border: `1px solid ${tone.border}`,
              background: tone.bg,
              color: tone.color,
              borderRadius: 999,
              padding: "6px 12px",
              textDecoration: "none",
              fontWeight: 500
            }}
          >
            {action.label}
          </Link>
        );
      })}
    </div>
  );
}

