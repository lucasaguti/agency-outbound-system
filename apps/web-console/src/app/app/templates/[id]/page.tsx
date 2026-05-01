import { use } from "react";

export default function TemplateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <section>
      <h1>Template Detail</h1>
      <p>ID: {id}</p>
    </section>
  );
}

