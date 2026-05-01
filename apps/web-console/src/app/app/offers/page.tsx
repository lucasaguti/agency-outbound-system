import Link from "next/link";

export default function OffersPage() {
  return (
    <section>
      <h1>Offers</h1>
      <p>Catalog list page for offers.</p>
      <Link href="/app/offers/new">Create</Link>
    </section>
  );
}

