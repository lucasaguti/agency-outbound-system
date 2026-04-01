"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asObject, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";
import { createClientsApi } from "./api/clients-api";
import { ClientOnboardingSummaryCard } from "./client-onboarding-summary-card";
import { inferOnboardingState, OnboardingStateBadge } from "./client-readiness-badges";

export function ClientDetailScreen({ clientId }: { clientId: string }) {
  const api = useApi();
  const clientsApi = useMemo(() => createClientsApi(api), [api]);

  const [client, setClient] = useState<Record<string, unknown> | null>(null);
  const [onboarding, setOnboarding] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [clientData, onboardingData] = await Promise.all([clientsApi.get(clientId), clientsApi.getOnboarding(clientId)]);
      setClient(clientData);
      setOnboarding(onboardingData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load client detail");
    } finally {
      setLoading(false);
    }
  }, [clientId, clientsApi]);

  useEffect(() => {
    void load();
  }, [load]);

  const activeProfile = asObject(onboarding?.activeProfile);
  const sendingIdentities = asArray(onboarding?.sendingIdentities);
  const offers = asArray(onboarding?.currentOffers);
  const campaignSummary = asObject(onboarding?.campaignSummary);
  const latestCampaigns = asArray(campaignSummary.latestCampaigns);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Client detail</h1>
        <small>
          clientId: {clientId} · <Link href="/admin/clients">Back to clients</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading client…</p> : null}

      {!loading && client ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Client summary</h2>
            <div>Name: {asString(client.displayName)}</div>
            <div>Legal name: {asString(client.legalName)}</div>
            <div>Status: {asString(client.status)}</div>
            <div>
              Onboarding state: <OnboardingStateBadge state={inferOnboardingState(client)} />
            </div>
            <div>Primary contact: {asString(client.primaryContactName)} · {asString(client.primaryContactEmail)}</div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href={`/admin/clients/${encodeURIComponent(clientId)}/edit`}>Edit client</Link>
              <Link href={`/admin/clients/${encodeURIComponent(clientId)}/onboarding`}>Open onboarding workspace</Link>
            </div>
          </article>

          <ClientOnboardingSummaryCard clientId={clientId} snapshot={onboarding} />

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Dependency summary</h2>
            <div>Active profile: {activeProfile.id ? asString(activeProfile.profileName) : "none"}</div>
            <div>Sending identities: {sendingIdentities.length}</div>
            <div>Current offers: {offers.length}</div>
            <div>Total campaigns: {String(campaignSummary.totalCampaigns ?? latestCampaigns.length)}</div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href="/admin/sending-identities">Manage sending identities</Link>
              <Link href="/admin/offers">Manage offers</Link>
              <Link href="/admin/campaigns">Manage campaigns</Link>
            </div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Recent campaigns</h2>
            {latestCampaigns.length === 0 ? <p style={{ margin: 0 }}>No campaigns yet for this client.</p> : null}
            {latestCampaigns.map((campaign, index) => (
              <div key={asString(campaign.id, `cmp-${index}`)} style={{ borderTop: index ? "1px solid #f3f4f6" : "none", paddingTop: index ? 8 : 0 }}>
                <div>{asString(campaign.campaignName)}</div>
                <small>
                  status:{asString(campaign.status, "n/a")} · updated:{asString(campaign.updatedAt, "n/a")}
                </small>
              </div>
            ))}
          </article>
        </>
      ) : null}
    </section>
  );
}

