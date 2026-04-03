"use client";

export function ClientSummaryHero({
  title,
  subtitle,
  badge
}: {
  title: string;
  subtitle: string;
  badge?: string;
}) {
  return (
    <header style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 14, background: "#ffffff", display: "grid", gap: 6 }}>
      {badge ? (
        <small style={{ display: "inline-flex", width: "fit-content", padding: "2px 8px", borderRadius: 999, border: "1px solid #bfdbfe", background: "#eff6ff", color: "#1d4ed8" }}>
          {badge}
        </small>
      ) : null}
      <h1 style={{ margin: 0 }}>{title}</h1>
      <p style={{ margin: 0, color: "#4b5563" }}>{subtitle}</p>
    </header>
  );
}

