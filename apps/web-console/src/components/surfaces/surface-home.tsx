import { API_BASE_URL } from "@/lib/config/env";

export function SurfaceHome({
  title,
  description,
  route,
  examples
}: {
  title: string;
  description: string;
  route: string;
  examples: string[];
}) {
  return (
    <section style={{ display: "grid", gap: 12 }}>
      <h1 style={{ marginBottom: 0 }}>{title}</h1>
      <p style={{ marginTop: 0 }}>{description}</p>
      <div style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 14, background: "#ffffff" }}>
        <p style={{ marginTop: 0 }}>
          <strong>Route namespace:</strong> <code>{route}</code>
        </p>
        <p>
          <strong>Shared API base:</strong> <code>{API_BASE_URL}</code>
        </p>
        <p style={{ marginBottom: 6 }}>
          <strong>Initial scaffold capabilities:</strong>
        </p>
        <ul style={{ marginTop: 0 }}>
          {examples.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
