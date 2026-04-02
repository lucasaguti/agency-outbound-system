"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { useApi } from "@/providers/api-provider";
import { createClientProfilesApi } from "./api/client-profiles-api";
import { ClientProfileForm } from "./client-profile-form";

export function ClientProfileEditScreen({ profileId }: { profileId: string }) {
  const api = useApi();
  const router = useRouter();
  const profilesApi = useMemo(() => createClientProfilesApi(api), [api]);

  const [record, setRecord] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRecord(await profilesApi.get(profileId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load client profile");
    } finally {
      setLoading(false);
    }
  }, [profileId, profilesApi]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Edit client profile</h1>
        <small>
          <Link href={`/admin/client-profiles/${encodeURIComponent(profileId)}`}>Back to detail</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading profile…</p> : null}
      {!loading && record ? (
        <ClientProfileForm
          mode="edit"
          initial={record}
          onSuccess={(saved) => {
            const id = typeof saved.id === "string" ? saved.id : profileId;
            router.push(`/admin/client-profiles/${encodeURIComponent(id)}`);
          }}
        />
      ) : null}
    </section>
  );
}

