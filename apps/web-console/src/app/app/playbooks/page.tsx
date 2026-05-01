import Link from "next/link";

export default function PlaybooksPage() {
  return (
    <section>
      <h1>Playbooks</h1>
      <p>Catalog list page for playbooks.</p>
      <Link href="/app/playbooks/new">Create</Link>
    </section>
  );
}

