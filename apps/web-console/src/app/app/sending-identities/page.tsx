import Link from "next/link";

export default function SendingIdentitiesPage() {
  return (
    <section>
      <h1>Sending Identities</h1>
      <p>Catalog list page for sending identities.</p>
      <Link href="/app/sending-identities/new">Create</Link>
    </section>
  );
}

