"use client";

export function EmptyStatePanel({ title, description }: { title: string; description: string }) {
  return (
    <article style={{ border: "1px dashed #cbd5e1", borderRadius: 10, padding: 14, background: "#f8fafc" }}>
      <h2 style={{ marginTop: 0, marginBottom: 6, fontSize: 16 }}>{title}</h2>
      <p style={{ margin: 0, color: "#334155" }}>{description}</p>
    </article>
  );
}

