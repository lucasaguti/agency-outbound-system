"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asObject, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createClientsApi } from "./api/clients-api";
import { inferOnboardingState, OnboardingStateBadge } from "./client-readiness-badges";

export function ClientOnboardingScreen({ clientId }: { clientId: string }) {
  const api = useApi();
  const clientsApi = useMemo(() => createClientsApi(api), [api]);

  const [snapshot, setSnapshot] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSnapshot(await clientsApi.getOnboarding(clientId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load onboarding snapshot");
    } finally {
      setLoading(false);
    }
  }, [clientId, clientsApi]);

  useEffect(() => {
    void load();
  }, [load]);

  const client = asObject(snapshot?.client);
  const activeProfile = asObject(snapshot?.activeProfile);
  const identities = asArray(snapshot?.sendingIdentities);
  const offers = asArray(snapshot?.currentOffers);
  const campaignSummary = asObject(snapshot?.campaignSummary);

  const checklist = [
    { label: "Client profile linked", done: Boolean(activeProfile.id), link: "/admin/campaigns/new" },
    { label: "At least one sending identity available", done: identities.length > 0, link: "/admin/sending-identities" },
    { label: "At least one active offer ready", done: offers.length > 0, link: "/admin/offers" },
    {
      label: "Campaign dependency visible",
      done: typeof campaignSummary.totalCampaigns === "number",
      link: "/admin/campaigns"
    }
  ];

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Client onboarding workspace</h1>
        <small>
          clientId: {clientId} · <Link href={`/admin/clients/${encodeURIComponent(clientId)}`}>Back to client detail</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading onboarding snapshot…</p> : null}

      {!loading && snapshot ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Current onboarding state</h2>
            <div>Client: {asString(client.displayName)}</div>
            <div>
              State: <OnboardingStateBadge state={inferOnboardingState(client)} />
            </div>
            <p style={{ marginBottom: 0 }}>
              This is the Step 43 scaffold surface. Deep dependency workflows and inline editors are intentionally deferred to Step 44.
            </p>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Dependency checklist</h2>
            {checklist.map((item) => (
              <div key={item.label} style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
                <div>
                  <strong>{item.done ? "✓" : "○"}</strong> {item.label}
                </div>
                <Link href={item.link}>Open dependency</Link>
              </div>
            ))}
          </article>
        </>
      ) : null}
    </section>
  );
}

