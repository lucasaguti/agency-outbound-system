import Link from "next/link";

export default function NotFound() {
  return (
    <section>
      <h1>Route not found</h1>
      <p>The requested console route does not exist.</p>
      <Link href="/">Return to web-console home</Link>
    </section>
  );
}
