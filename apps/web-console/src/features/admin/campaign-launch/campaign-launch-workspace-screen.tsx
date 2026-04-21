"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asString } from "@/features/admin/shared/value-utils";
import { createCampaignsApi } from "@/features/campaigns/api/campaigns-api";
import { useApi } from "@/providers/api-provider";

const STAGES = [
  {
    key: "strategy",
    title: "Strategy",
    includes: ["Playbook", "Playbook Version", "Offer"]
  },
  {
    key: "sequence-copy",
    title: "Sequence & Copy",
    includes: ["Sequence Preset", "Template readiness"]
  },
  {
    key: "assembly",
    title: "Campaign Assembly",
    includes: ["Campaign core fields", "Client profile", "Selected dependencies"]
  },
  {
    key: "readiness-launch",
    title: "Readiness & Launch",
    includes: ["Run launch checks", "Approve", "Activate"]
  }
] as const;

export function CampaignLaunchWorkspaceScreen({ campaignId }: { campaignId: string }) {
  const api = useApi();
  const campaignsApi = useMemo(() => createCampaignsApi(api), [api]);

  const [campaign, setCampaign] = useState<Record<string, unknown> | null>(null);
  const [launchChecks, setLaunchChecks] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const detail = await campaignsApi.get(campaignId);
      setCampaign(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load campaign launch workspace");
    } finally {
      setLoading(false);
    }
  }, [campaignId, campaignsApi]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onRunLaunchChecks() {
    setError(null);
    setNotice(null);
    try {
      const checks = await campaignsApi.runLaunchChecks(campaignId);
      setLaunchChecks(checks);
      setNotice("Launch checks completed. Review blockers and next actions below.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run launch checks");
    }
  }

  const status = asString(campaign?.status, "UNKNOWN");
  const blockerSummary =
    status === "DRAFT"
      ? "Campaign is still draft. Run launch checks to evaluate launch readiness."
      : status === "AWAITING_LAUNCH_CHECKS"
        ? "Campaign requires approval before activation."
        : status === "APPROVED"
          ? "Campaign is approved and can be activated."
          : "Campaign lifecycle is active; monitor runtime and evidence.";

  const nextActionLabel =
    status === "DRAFT"
      ? "Run launch checks"
      : status === "AWAITING_LAUNCH_CHECKS"
        ? "Approve campaign"
        : status === "APPROVED"
          ? "Activate campaign"
          : "Review campaign detail timeline";

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0 }}>Campaign launch workspace</h1>
          <small>
            campaign: {asString(campaign?.campaignName, campaignId)} · <Link href="/admin/campaigns/launch">Workspace home</Link>
          </small>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link href={`/admin/campaigns/${encodeURIComponent(campaignId)}`}>Open campaign detail</Link>
          <Link href="/admin/campaigns/new">Create another campaign</Link>
          <button type="button" onClick={() => void load()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
        <h2 style={{ marginTop: 0 }}>Stage model</h2>
        <nav aria-label="campaign-launch-stages" style={{ display: "grid", gap: 8 }}>
          {STAGES.map((stage, index) => (
            <div key={stage.key} style={{ borderTop: index ? "1px solid #f3f4f6" : "none", paddingTop: index ? 8 : 0 }}>
              <strong>
                {index + 1}. {stage.title}
              </strong>
              <div>{stage.includes.join(" · ")}</div>
            </div>
          ))}
        </nav>
      </article>

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
        <h2 style={{ marginTop: 0 }}>Pinned blockers and next actions</h2>
        <p style={{ marginTop: 0 }}>{blockerSummary}</p>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          <li>Next action: {nextActionLabel}</li>
          <li>
            Strategy links: <Link href="/admin/playbooks">Playbooks</Link> · <Link href="/admin/offers">Offers</Link>
          </li>
          <li>
            Sequence & copy links: <Link href="/admin/sequence-presets">Sequence presets</Link> · <Link href="/admin/templates">Templates</Link>
          </li>
          <li>
            Campaign controls: <Link href={`/admin/campaigns/${encodeURIComponent(campaignId)}`}>Lifecycle controls</Link>
          </li>
        </ul>
        <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" onClick={() => void onRunLaunchChecks()} disabled={loading}>
            Run launch checks
          </button>
          <Link href={`/admin/campaigns/${encodeURIComponent(campaignId)}`}>Approve / activate from campaign detail</Link>
        </div>
      </article>

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
        <h2 style={{ marginTop: 0 }}>Readiness evidence (current session)</h2>
        {!launchChecks ? <p>No launch checks executed in this workspace session yet.</p> : null}
        {launchChecks ? (
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>passed: {String(Boolean(launchChecks.passed))}</li>
            <li>campaignId: {asString(launchChecks.campaignId, campaignId)}</li>
            <li>check count: {Array.isArray(launchChecks.checks) ? launchChecks.checks.length : 0}</li>
          </ul>
        ) : null}
      </article>
    </section>
  );
}

