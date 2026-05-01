import Link from "next/link";

export default function SequencePresetsPage() {
  return (
    <section>
      <h1>Sequence Presets</h1>
      <p>Catalog list page for sequence presets.</p>
      <Link href="/app/sequence-presets/new">Create</Link>
    </section>
  );
}

