"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SequencePresetForm } from "./sequence-preset-form";

export function SequencePresetCreateScreen() {
  const router = useRouter();

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Create sequence preset</h1>
        <small>
          <Link href="/admin/sequence-presets">Back to sequence presets</Link>
        </small>
      </header>

      <SequencePresetForm
        mode="create"
        onSuccess={(saved) => {
          const id = typeof saved.id === "string" ? saved.id : "";
          if (id) router.push(`/admin/sequence-presets/${encodeURIComponent(id)}`);
        }}
      />
    </section>
  );
}

