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
  const dependencySummaries = asObject(onboarding?.dependencySummaries);
  const profileSummary = asObject(dependencySummaries.profile);
  const identitySummary = asObject(dependencySummaries.identities);
  const mappingSummary = asObject(dependencySummaries.mapping);
  const campaignUsage = asObject(dependencySummaries.campaignUsage);
  const activeProfileSummary = asObject(profileSummary.activeProfile);
  const identityRows = asArray(identitySummary.identities);
  const recentCampaign = asObject(campaignUsage.mostRecentCampaign);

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

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Dependency linkage cards</h2>

            <article style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 10, display: "grid", gap: 6 }}>
              <strong>Client profile</strong>
              <div>Total profiles: {asString(profileSummary.totalProfiles, "0")}</div>
              <div>Active profile id: {asString(activeProfileSummary.id, "none")}</div>
              <div>Readiness: {asString(activeProfileSummary.readiness, "NOT_CONFIGURED")}</div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Link href="/admin/campaigns/new">Create profile via campaign setup</Link>
                <Link href={`/admin/clients/${encodeURIComponent(clientId)}/onboarding`}>Open onboarding linkage</Link>
              </div>
            </article>

            <article style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 10, display: "grid", gap: 6 }}>
              <strong>Sending identities</strong>
              <div>Total linked: {asString(identitySummary.totalIdentities, "0")}</div>
              <div>Launch ready: {asString(identitySummary.launchReadyCount, "0")}</div>
              <div>Warnings: {asString(identitySummary.warningCount, "0")}</div>
              {identityRows.length > 0 ? (
                <small>
                  Top identity: {asString(identityRows[0]?.fromEmail, "n/a")} · {asString(identityRows[0]?.warmupState, "n/a")} ·{" "}
                  {asString(identityRows[0]?.reputationStatus, "n/a")}
                </small>
              ) : null}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Link href="/admin/sending-identities">Manage identities</Link>
                <Link href={`/admin/clients/${encodeURIComponent(clientId)}/onboarding`}>View readiness context</Link>
              </div>
            </article>

            <article style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 10, display: "grid", gap: 6 }}>
              <strong>Qualification / import mapping</strong>
              <div>Configured: {String(Boolean(mappingSummary.mappingConfigured))}</div>
              <div>Latest update: {asString(mappingSummary.latestMappingUpdateAt, "n/a")}</div>
              <div>Validation warnings: {asString(mappingSummary.validationWarningsCount, "0")}</div>
              {asString(mappingSummary.blockerHint) ? <small>{asString(mappingSummary.blockerHint)}</small> : null}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Link href="/admin/qualification">Open qualification mapping</Link>
                <Link href={`/admin/clients/${encodeURIComponent(clientId)}/onboarding`}>Open onboarding blockers</Link>
              </div>
            </article>

            <article style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 10, display: "grid", gap: 6 }}>
              <strong>Campaign usage</strong>
              <div>Total campaigns: {asString(campaignUsage.totalCampaigns, "0")}</div>
              <div>Active campaigns: {asString(campaignUsage.activeCampaignCount, "0")}</div>
              <div>Draft campaigns: {asString(campaignUsage.draftCampaignCount, "0")}</div>
              <div>Last activity: {asString(campaignUsage.lastActivityAt, "n/a")}</div>
              {recentCampaign.id ? (
                <small>
                  Most recent: {asString(recentCampaign.campaignName, "n/a")} · {asString(recentCampaign.status, "n/a")}
                </small>
              ) : null}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Link href="/admin/campaigns/new">Create campaign</Link>
                <Link href="/admin/campaigns">View campaigns</Link>
              </div>
            </article>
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

