"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { TemplateForm } from "./template-form";

export function TemplateCreateScreen() {
  const router = useRouter();

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Create template</h1>
        <small>
          <Link href="/admin/templates">Back to templates</Link>
        </small>
      </header>

      <TemplateForm
        mode="create"
        onSuccess={(saved) => {
          const id = typeof saved.id === "string" ? saved.id : "";
          if (id) router.push(`/admin/templates/${encodeURIComponent(id)}`);
        }}
      />
    </section>
  );
}

