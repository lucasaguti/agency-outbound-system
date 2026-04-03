"use client";

export function StatusFieldGrid({
  fields
}: {
  fields: Array<{ label: string; value: string }>;
}) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 8 }}>
      {fields.map((field, index) => (
        <article key={`${field.label}-${index}`} style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 10, background: "#ffffff", display: "grid", gap: 2 }}>
          <small style={{ color: "#6b7280" }}>{field.label}</small>
          <strong>{field.value}</strong>
        </article>
      ))}
    </div>
  );
}

