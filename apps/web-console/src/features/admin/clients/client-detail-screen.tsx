"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DependencyListCard } from "@/components/detail/DependencyListCard";
import { DetailPageHeader } from "@/components/detail/DetailPageHeader";
import { DetailSummaryCard } from "@/components/detail/DetailSummaryCard";
import { NextActionPanel } from "@/components/detail/NextActionPanel";
import { RelatedObjectsPanel } from "@/components/detail/RelatedObjectsPanel";
import { StatusFieldGrid } from "@/components/detail/StatusFieldGrid";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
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
  const [notice, setNotice] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<MutationEvidence | null>(null);
  const [mutating, setMutating] = useState(false);
  const [dependencyImpact, setDependencyImpact] = useState<Record<string, unknown> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [clientData, onboardingData] = await Promise.all([clientsApi.get(clientId), clientsApi.getOnboarding(clientId)]);
      setClient(clientData);
      setOnboarding(onboardingData);
      setDependencyImpact(await clientsApi.getDependencyImpact(clientId));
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
  const dependencyCounts = asObject(dependencyImpact?.dependencyCounts);
  const guardedDelete = asObject(dependencyImpact?.guardedDelete);

  const nextAction = activeProfile.id
    ? {
        label: "Create campaign",
        reason: "Client profile linkage exists; campaign setup is the next lifecycle step.",
        href: "/admin/campaigns/new",
        blocked: false
      }
    : {
        label: "Create client profile",
        reason: "Client profile is required before launchable campaign configuration.",
        href: `/admin/client-profiles/new?clientId=${encodeURIComponent(clientId)}`,
        blocked: true,
        blockers: ["No active client profile is currently linked"]
      };

  const relatedObjects = [
    { type: "Client profile", label: asString(activeProfile.displayLabel, "Create profile"), href: "/admin/client-profiles", status: asString(activeProfile.readiness, "NOT_CONFIGURED") },
    { type: "Campaigns", label: `${asString(campaignSummary.totalCampaigns, "0")} linked campaign(s)`, href: "/admin/campaigns", status: asString(campaignSummary.activeCampaignCount, "0") + " active" },
    { type: "Reports", label: "Client reporting overview", href: "/client/reports" }
  ];

  const dependencyItems = [
    {
      id: "profile",
      label: "Client profile linkage",
      status: activeProfile.id ? ("ok" as const) : ("blocked" as const),
      details: activeProfile.id ? "Profile is linked" : "Create a client profile to proceed",
      href: "/admin/client-profiles"
    },
    {
      id: "identity",
      label: "Sending identities",
      status: sendingIdentities.length > 0 ? ("ok" as const) : ("warn" as const),
      details: `${sendingIdentities.length} linked identity records`,
      href: "/admin/sending-identities"
    },
    {
      id: "offers",
      label: "Offer readiness",
      status: offers.length > 0 ? ("ok" as const) : ("warn" as const),
      details: `${offers.length} current offers`,
      href: "/admin/offers"
    }
  ];

  async function onArchive() {
    if (mutating) return;
    setMutating(true);
    setError(null);
    setNotice(null);
    try {
      const response = await clientsApi.archive(clientId);
      setNotice("Client archived successfully. Campaign creation for this client is now blocked.");
      setEvidence(getMutationEvidence(response));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to archive client");
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setMutating(false);
    }
  }

  async function onDeleteAttempt() {
    if (mutating) return;
    setMutating(true);
    setError(null);
    setNotice(null);
    try {
      await clientsApi.delete(clientId);
      setNotice("Unexpected delete success.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete is blocked by policy");
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setMutating(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <DetailPageHeader
        title={asString(client?.displayName, "Client detail")}
        objectLabel="Client"
        statuses={[asString(client?.status, "UNKNOWN")]}
        parentContext={[{ label: "clientId", value: clientId, href: "/admin/clients" }]}
        primaryAction={<Link href={`/admin/clients/${encodeURIComponent(clientId)}/edit`}>Edit client</Link>}
        secondaryActions={<Link href="/admin/clients">Back to clients</Link>}
        metadata={[
          { label: "Onboarding state", value: asString(inferOnboardingState(client ?? {}), "UNKNOWN") },
          { label: "Profiles", value: asString(profileSummary.totalProfiles, "0") },
          { label: "Campaigns", value: asString(campaignSummary.totalCampaigns, "0") }
        ]}
      />

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} evidence={evidence} />
      {loading ? <p>Loading client…</p> : null}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
        <NextActionPanel primary={nextAction} emptyLabel="No immediate action available." />
        <RelatedObjectsPanel title="Related objects" items={relatedObjects} emptyLabel="No related objects." />
        <DependencyListCard title="Dependencies" items={dependencyItems} emptyLabel="No dependency signals available." />
      </div>

      {!loading && client ? (
        <>
          <DetailSummaryCard title="Client summary">
            <StatusFieldGrid
              fields={[
                { label: "Name", value: asString(client.displayName) },
                { label: "Legal name", value: asString(client.legalName) },
                { label: "Status", value: asString(client.status) },
                { label: "Primary contact", value: `${asString(client.primaryContactName)} · ${asString(client.primaryContactEmail)}` }
              ]}
            />
            {asString(client.status) === "INACTIVE" ? (
              <div style={{ color: "#92400e", background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 8, padding: 8 }}>
                Archived client: hidden from default active selectors and blocked for new campaign dependency usage.
              </div>
            ) : null}
            <div>
              Onboarding state: <OnboardingStateBadge state={inferOnboardingState(client)} />
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href={`/admin/clients/${encodeURIComponent(clientId)}/edit`}>Edit client</Link>
              <Link href={`/admin/clients/${encodeURIComponent(clientId)}/onboarding`}>Open onboarding workspace</Link>
              <Link href={`/admin/client-profiles/new?clientId=${encodeURIComponent(clientId)}`}>Create client profile</Link>
              <Link href="/admin/client-profiles">Manage client profiles</Link>
            </div>
          </DetailSummaryCard>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Lifecycle controls</h2>
            <p style={{ margin: 0 }}>
              Archive/deactivate is the primary removal path. Hard delete is intentionally disabled in API by policy.
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => void onArchive()}
                disabled={mutating || asString(client.status) === "INACTIVE"}
              >
                {mutating ? "Working…" : asString(client.status) === "INACTIVE" ? "Already archived" : "Archive client"}
              </button>
            </div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Dependency impact summary</h2>
            <div>Campaigns total: {asString(dependencyCounts.campaignsTotal, "0")}</div>
            <div>Campaigns active: {asString(dependencyCounts.campaignsActive, "0")}</div>
            <div>Profiles: {asString(dependencyCounts.profilesTotal, "0")}</div>
            <div>Identities: {asString(dependencyCounts.identitiesTotal, "0")}</div>
            <div>Offers: {asString(dependencyCounts.offersTotal, "0")}</div>
            <div>Accounts: {asString(dependencyCounts.accountsTotal, "0")}</div>
            <div>Contacts: {asString(dependencyCounts.contactsTotal, "0")}</div>
            <div>Threads: {asString(dependencyCounts.threadsTotal, "0")}</div>
            <div>Handoffs: {asString(dependencyCounts.handoffsTotal, "0")}</div>
            <div>Research runs: {asString(dependencyCounts.researchRunsTotal, "0")}</div>
          </article>

          <article style={{ border: "1px solid #fecaca", borderRadius: 10, padding: 12, display: "grid", gap: 8, background: "#fef2f2" }}>
            <h2 style={{ marginTop: 0, marginBottom: 0, color: "#991b1b" }}>Advanced destructive actions</h2>
            <p style={{ margin: 0, color: "#7f1d1d" }}>
              Delete endpoint is disabled. This button validates server-side guard behavior and should return a policy block.
            </p>
            <div>
              <small>
                guardedDelete.enabled: {String(Boolean(guardedDelete.enabled))} · blocked: {String(Boolean(guardedDelete.blocked))} · reason:
                {" "}
                {asString(guardedDelete.reason, "n/a")}
              </small>
            </div>
            <div>
              <button type="button" onClick={() => void onDeleteAttempt()} disabled={mutating}>
                {mutating ? "Working…" : "Attempt guarded delete (expected blocked)"}
              </button>
            </div>
          </article>

          <ClientOnboardingSummaryCard clientId={clientId} snapshot={onboarding} />

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0, marginBottom: 0 }}>Dependency summary</h2>
            <div>Active profile: {activeProfile.id ? asString(activeProfile.displayLabel) : "none"}</div>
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
              <div>
                Temporal policy: {asString(activeProfileSummary.allowedSendWindowStartLocal, "n/a")} -{" "}
                {asString(activeProfileSummary.allowedSendWindowEndLocal, "n/a")}
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Link href={`/admin/client-profiles/new?clientId=${encodeURIComponent(clientId)}`}>Create profile</Link>
                <Link href="/admin/client-profiles">Open profile surface</Link>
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
                {recentCampaign.id ? (
                  <>
                    <Link href={`/admin/campaigns/${encodeURIComponent(asString(recentCampaign.id, ""))}`}>Open most recent campaign</Link>
                    <Link href={`/admin/sequence-enrollments?campaignId=${encodeURIComponent(asString(recentCampaign.id, ""))}`}>View enrollments</Link>
                    <Link href={`/admin/campaigns/${encodeURIComponent(asString(recentCampaign.id, ""))}/economics`}>View economics</Link>
                  </>
                ) : null}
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

