import { use } from "react";

export default function OfferDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <section>
      <h1>Offer Detail</h1>
      <p>ID: {id}</p>
    </section>
  );
}

