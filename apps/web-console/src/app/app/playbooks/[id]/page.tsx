import { use } from "react";

export default function PlaybookDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <section>
      <h1>Playbook Detail</h1>
      <p>ID: {id}</p>
    </section>
  );
}

