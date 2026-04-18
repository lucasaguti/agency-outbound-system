"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { asString } from "@/features/admin/shared/value-utils";
import { PlaybookVersionForm } from "./playbook-version-form";

export function PlaybookVersionCreateScreen({ playbookId }: { playbookId: string }) {
  const router = useRouter();
  const [immutabilityWarning, setImmutabilityWarning] = useState<string | null>(null);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Create playbook version</h1>
        <small>
          playbookId: {playbookId} · <Link href={`/admin/playbooks/${encodeURIComponent(playbookId)}`}>Back to playbook detail</Link>
        </small>
      </header>

      {immutabilityWarning ? (
        <article style={{ border: "1px solid #fca5a5", background: "#fef2f2", borderRadius: 10, padding: 10 }}>
          <strong>Immutability guardrail</strong>
          <p style={{ marginBottom: 0 }}>{immutabilityWarning}</p>
        </article>
      ) : null}

      <PlaybookVersionForm
        mode="create"
        playbookId={playbookId}
        onImmutabilityBlocked={setImmutabilityWarning}
        onSuccess={(saved) => {
          const versionId = asString(saved.id, "");
          if (!versionId) {
            router.push(`/admin/playbooks/${encodeURIComponent(playbookId)}`);
            return;
          }
          router.push(`/admin/playbooks/${encodeURIComponent(playbookId)}?version=${encodeURIComponent(versionId)}`);
        }}
      />
    </section>
  );
}

