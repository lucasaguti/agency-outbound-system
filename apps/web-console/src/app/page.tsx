import Link from "next/link";

export default function HomePage() {
  return (
    <section style={{ display: "grid", gap: 12 }}>
      <h1 style={{ marginBottom: 0 }}>Single Web Console</h1>
      <p style={{ marginTop: 0 }}>
        Step 17 consolidates legacy frontends into one Next.js app with explicit URL surfaces.
      </p>
      <ul>
        <li>
          <Link href="/admin">Go to /admin</Link>
        </li>
        <li>
          <Link href="/operator">Go to /operator</Link>
        </li>
        <li>
          <Link href="/client">Go to /client</Link>
        </li>
      </ul>
    </section>
  );
}
