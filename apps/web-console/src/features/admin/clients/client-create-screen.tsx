"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClientForm } from "./client-form";

export function ClientCreateScreen() {
  const router = useRouter();

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Create client</h1>
        <small>
          <Link href="/admin/clients">Back to clients</Link>
        </small>
      </header>

      <ClientForm
        mode="create"
        onSuccess={(created) => {
          const id = typeof created.id === "string" ? created.id : "";
          if (id) {
            router.push(`/admin/clients/${encodeURIComponent(id)}`);
            return;
          }
          router.push("/admin/clients");
        }}
      />
    </section>
  );
}

