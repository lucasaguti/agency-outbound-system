import Link from "next/link";

export default function GeographyPage() {
  return (
    <section>
      <h1>Geography</h1>
      <p>Catalog list page for geographic coverage.</p>
      <Link href="/app/geography/new">Create</Link>
    </section>
  );
}

