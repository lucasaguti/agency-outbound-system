import { use } from "react";

export default function GeographyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <section>
      <h1>Geography Detail</h1>
      <p>ID: {id}</p>
    </section>
  );
}

