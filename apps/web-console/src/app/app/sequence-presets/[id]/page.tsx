import { use } from "react";

export default function SequencePresetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <section>
      <h1>Sequence Preset Detail</h1>
      <p>ID: {id}</p>
    </section>
  );
}

