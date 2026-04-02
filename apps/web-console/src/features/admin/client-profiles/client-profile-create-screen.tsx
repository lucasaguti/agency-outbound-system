"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClientProfileForm } from "./client-profile-form";

export function ClientProfileCreateScreen({ clientId }: { clientId?: string }) {
  const router = useRouter();

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Create client profile</h1>
        <small>
          <Link href="/admin/client-profiles">Back to profile list</Link>
        </small>
      </header>

      <ClientProfileForm
        mode="create"
        forcedClientId={clientId}
        onSuccess={(saved) => {
          const id = typeof saved.id === "string" ? saved.id : "";
          if (id) {
            router.push(`/admin/client-profiles/${encodeURIComponent(id)}`);
          }
        }}
      />
    </section>
  );
}

