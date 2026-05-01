import { use } from "react";

export default function SendingIdentityDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <section>
      <h1>Sending Identity Detail</h1>
      <p>ID: {id}</p>
    </section>
  );
}

