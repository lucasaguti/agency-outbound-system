"use client";

import Link from "next/link";
import { asArray, asObject, asString } from "@/features/admin/shared/value-utils";
import { inferOnboardingState, OnboardingStateBadge } from "./client-readiness-badges";

export function ClientOnboardingSummaryCard({ clientId, snapshot }: { clientId: string; snapshot: Record<string, unknown> | null }) {
  if (!snapshot) {
    return (
      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
        <h2 style={{ marginTop: 0 }}>Onboarding readiness</h2>
        <p style={{ marginBottom: 0 }}>No onboarding snapshot available yet.</p>
      </article>
    );
  }

  const client = asObject(snapshot.client);
  const activeProfile = asObject(snapshot.activeProfile);
  const offers = asArray(snapshot.currentOffers);
  const identities = asArray(snapshot.sendingIdentities);
  const campaignSummary = asObject(snapshot.campaignSummary);
  const latestCampaigns = asArray(campaignSummary.latestCampaigns);

  return (
    <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
      <h2 style={{ marginTop: 0, marginBottom: 0 }}>Onboarding readiness</h2>
      <div>
        <OnboardingStateBadge state={inferOnboardingState(client)} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 8 }}>
        <div style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 8 }}>
          <strong>Profile</strong>
          <div>{activeProfile.id ? asString(activeProfile.displayLabel) : "Not linked"}</div>
        </div>
        <div style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 8 }}>
          <strong>Sending identities</strong>
          <div>{identities.length}</div>
        </div>
        <div style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 8 }}>
          <strong>Offers</strong>
          <div>{offers.length}</div>
        </div>
        <div style={{ border: "1px solid #f3f4f6", borderRadius: 8, padding: 8 }}>
          <strong>Campaigns</strong>
          <div>{String(campaignSummary.totalCampaigns ?? latestCampaigns.length)}</div>
        </div>
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        <strong>Continuation links</strong>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/admin/sending-identities">Sending identities</Link>
          <Link href="/admin/offers">Offers</Link>
          <Link href="/admin/campaigns">Campaigns</Link>
          <Link href={`/admin/clients/${encodeURIComponent(clientId)}/onboarding`}>Onboarding workspace</Link>
        </div>
      </div>
    </article>
  );
}

