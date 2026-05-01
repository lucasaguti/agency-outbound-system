import Link from "next/link";

export default function TemplatesPage() {
  return (
    <section>
      <h1>Templates</h1>
      <p>Catalog list page for templates.</p>
      <Link href="/app/templates/new">Create</Link>
    </section>
  );
}

