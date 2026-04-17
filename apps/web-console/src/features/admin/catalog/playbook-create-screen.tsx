"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { asString } from "@/features/admin/shared/value-utils";
import { PlaybookForm } from "./playbook-form";

export function PlaybookCreateScreen() {
  const router = useRouter();

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Create playbook</h1>
        <small>
          <Link href="/admin/playbooks">Back to playbooks</Link>
        </small>
      </header>

      <PlaybookForm
        mode="create"
        onSuccess={(saved) => {
          const id = asString(saved.id, "");
          if (id) router.push(`/admin/playbooks/${encodeURIComponent(id)}`);
        }}
      />
    </section>
  );
}

