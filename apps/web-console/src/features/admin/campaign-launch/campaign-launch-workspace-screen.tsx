"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createAdminCatalogApi } from "@/features/admin/catalog/api/admin-catalog-api";
import { createOffersApi } from "@/features/admin/offers/api/offers-api";
import { asArray, asString } from "@/features/admin/shared/value-utils";
import { createSequencePresetsApi } from "@/features/admin/sequence-presets/api/sequence-presets-api";
import { createTemplatesApi } from "@/features/admin/templates/api/templates-api";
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

const TEMPLATE_TYPES = ["FIRST_TOUCH", "FOLLOW_UP_1", "FOLLOW_UP_2", "FOLLOW_UP_3", "BREAKUP", "MANUAL_REPLY_SUGGESTION"] as const;

type WorkspaceDraft = {
  stage: string;
  playbookId: string;
  playbookVersionId: string;
  offerProfileId: string;
  sequencePresetId: string;
};

type TemplateCoverageSummary = {
  approvedCount: number;
  totalForPlaybook: number;
  recommendedTypes: string[];
  approvedTypes: string[];
  missingRecommendedTypes: string[];
  fallbackCoverageExists: boolean;
};

function draftStorageKey(campaignId: string) {
  return `campaign-launch-workspace:${campaignId}`;
}

export function CampaignLaunchWorkspaceScreen({ campaignId }: { campaignId: string }) {
  const api = useApi();
  const searchParams = useSearchParams();
  const campaignsApi = useMemo(() => createCampaignsApi(api), [api]);
  const catalogApi = useMemo(() => createAdminCatalogApi(api), [api]);
  const offersApi = useMemo(() => createOffersApi(api), [api]);
  const presetsApi = useMemo(() => createSequencePresetsApi(api), [api]);
  const templatesApi = useMemo(() => createTemplatesApi(api), [api]);

  const [campaign, setCampaign] = useState<Record<string, unknown> | null>(null);
  const [launchChecks, setLaunchChecks] = useState<Record<string, unknown> | null>(null);
  const [playbook, setPlaybook] = useState<Record<string, unknown> | null>(null);
  const [playbookVersion, setPlaybookVersion] = useState<Record<string, unknown> | null>(null);
  const [offer, setOffer] = useState<Record<string, unknown> | null>(null);
  const [sequencePreset, setSequencePreset] = useState<Record<string, unknown> | null>(null);
  const [copyReviews, setCopyReviews] = useState<Record<string, unknown>[]>([]);
  const [templateSummary, setTemplateSummary] = useState<TemplateCoverageSummary>({
    approvedCount: 0,
    totalForPlaybook: 0,
    recommendedTypes: [],
    approvedTypes: [],
    missingRecommendedTypes: [],
    fallbackCoverageExists: false
  });

  const [selectedStage, setSelectedStage] = useState(searchParams.get("stage") || "strategy");
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [restoredNotice, setRestoredNotice] = useState<string | null>(null);

  const saveDraft = useCallback(
    (input: Partial<WorkspaceDraft>) => {
      if (typeof window === "undefined") return;
      const key = draftStorageKey(campaignId);
      const currentRaw = window.sessionStorage.getItem(key);
      const current: WorkspaceDraft = currentRaw
        ? (JSON.parse(currentRaw) as WorkspaceDraft)
        : {
            stage: selectedStage,
            playbookId: "",
            playbookVersionId: "",
            offerProfileId: "",
            sequencePresetId: ""
          };
      const next: WorkspaceDraft = { ...current, ...input };
      window.sessionStorage.setItem(key, JSON.stringify(next));
    },
    [campaignId, selectedStage]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const detail = await campaignsApi.get(campaignId);
      setCampaign(detail);

      const playbookVersionId = asString(detail.playbookVersionId, "");
      const offerProfileId = asString(detail.offerProfileId, "");
      const sequencePresetId = asString(detail.sequencePresetId, "");

      let versionRecord: Record<string, unknown> | null = null;
      let playbookRecord: Record<string, unknown> | null = null;

      if (playbookVersionId) {
        const versions = await catalogApi.listPlaybookVersions(asString(detail.playbookId, "")).catch(() => []);
        versionRecord = asArray(versions).find((row) => asString(row.id, "") === playbookVersionId) ?? null;
        setPlaybookVersion(versionRecord);

        const playbookIdFromVersion = asString(versionRecord?.playbookId, asString(detail.playbookId, ""));
        if (playbookIdFromVersion) {
          playbookRecord = await catalogApi.getPlaybook(playbookIdFromVersion).catch(() => null);
        }
      }

      if (!playbookRecord) {
        const fallbackPlaybookId = asString(detail.playbookId, "");
        if (fallbackPlaybookId) {
          playbookRecord = await catalogApi.getPlaybook(fallbackPlaybookId).catch(() => null);
        }
      }
      setPlaybook(playbookRecord);

      if (offerProfileId) {
        setOffer(await offersApi.get(offerProfileId).catch(() => null));
      } else {
        setOffer(null);
      }

      let sequencePresetRecord: Record<string, unknown> | null = null;
      if (sequencePresetId) {
        sequencePresetRecord = await presetsApi.get(sequencePresetId).catch(() => null);
      }
      setSequencePreset(sequencePresetRecord);

      const reviewRows = await campaignsApi.listCopyReviews(campaignId).catch(() => []);
      setCopyReviews(asArray(reviewRows));

      const allTemplates = await templatesApi.list().catch(() => []);
      const currentPlaybookId = asString(playbookRecord?.id, "");
      const templatesForPlaybook = allTemplates.filter((row) => asString(row.playbookId, "") === currentPlaybookId);
      const approvedCount = templatesForPlaybook.filter((row) => asString(row.status, "") === "APPROVED").length;
      const approvedTypes = Array.from(
        new Set(
          templatesForPlaybook
            .filter((row) => asString(row.status, "") === "APPROVED")
            .map((row) => asString(row.templateType, ""))
            .filter((value) => value.length > 0)
        )
      );
      const recommendedTypes = Array.from(
        new Set(
          asArray(sequencePresetRecord?.stepDefinitions)
            .flatMap((step) => asArray((step as Record<string, unknown>).recommendedTemplateTypes))
            .map((entry) => asString(entry, ""))
            .filter((value) => TEMPLATE_TYPES.includes(value as (typeof TEMPLATE_TYPES)[number]))
        )
      );
      const missingRecommendedTypes = recommendedTypes.filter((type) => !approvedTypes.includes(type));
      const fallbackCoverageExists = approvedTypes.length > 0 && missingRecommendedTypes.length > 0;

      setTemplateSummary({
        approvedCount,
        totalForPlaybook: templatesForPlaybook.length,
        recommendedTypes,
        approvedTypes,
        missingRecommendedTypes,
        fallbackCoverageExists
      });

      saveDraft({
        stage: selectedStage,
        playbookId: currentPlaybookId,
        playbookVersionId,
        offerProfileId,
        sequencePresetId
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load campaign launch workspace");
    } finally {
      setLoading(false);
    }
  }, [campaignId, campaignsApi, catalogApi, offersApi, presetsApi, templatesApi, saveDraft, selectedStage]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = draftStorageKey(campaignId);
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as WorkspaceDraft;
      if (parsed.stage) {
        setSelectedStage(parsed.stage);
        setRestoredNotice("Restored launch workspace draft selections from previous session state.");
      }
    } catch {
      // ignore invalid stored payload
    }
  }, [campaignId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function runLifecycleAction(action: () => Promise<unknown>, successMessage: string) {
    setMutating(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(successMessage);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lifecycle action failed");
    } finally {
      setMutating(false);
    }
  }

  async function onRunLaunchChecks() {
    await runLifecycleAction(async () => {
      const checks = await campaignsApi.runLaunchChecks(campaignId);
      setLaunchChecks(checks);
    }, "Launch checks completed. Review blockers and next actions below.");
  }

  function setStage(next: string) {
    setSelectedStage(next);
    saveDraft({ stage: next });
  }

  const status = asString(campaign?.status, "UNKNOWN");
  const sequencePresetStatus = asString(sequencePreset?.status, "");
  const selectedPlaybookId = asString(playbook?.id, asString(campaign?.playbookId, ""));
  const sequencePresetPlaybookId = asString(sequencePreset?.playbookId, "");
  const sequencePresetAligned = !!sequencePresetPlaybookId && !!selectedPlaybookId && sequencePresetPlaybookId === selectedPlaybookId;
  const sequenceStepCount = asArray(sequencePreset?.stepDefinitions).length;
  const hasApprovedPreset = sequencePresetStatus === "APPROVED";
  const hasCompleteRecommendedTemplateCoverage =
    templateSummary.recommendedTypes.length > 0 && templateSummary.missingRecommendedTypes.length === 0;
  const launchChecksPassed = Boolean(launchChecks?.passed);
  const latestCopyReview = (copyReviews[0] ?? null) as Record<string, unknown> | null;
  const latestCopyReviewStatus = asString(latestCopyReview?.reviewStatus, "");
  const copyReviewLaunchReady = latestCopyReviewStatus === "PASS" || latestCopyReviewStatus === "WARNING";
  const copyReviewState = !latestCopyReview ? "missing" : copyReviewLaunchReady ? "ready" : "blocking";

  const copyReviewGuidance =
    copyReviewState === "ready"
      ? `Latest copy review is ${latestCopyReviewStatus}.`
      : copyReviewState === "blocking"
        ? `Latest copy review status is ${latestCopyReviewStatus || "unknown"}. Set latest status to PASS or WARNING, then rerun launch checks.`
        : "No copy review record exists yet. Create one with PASS or WARNING status, then rerun launch checks.";

  const sequenceCopyReadinessState = !hasApprovedPreset
    ? "missing approved sequence preset"
    : !sequencePresetAligned
      ? "missing approved sequence preset"
      : !hasCompleteRecommendedTemplateCoverage && templateSummary.fallbackCoverageExists
        ? "fallback available but incomplete"
        : !hasCompleteRecommendedTemplateCoverage
          ? "missing recommended template coverage"
          : !launchChecksPassed
            ? "launch checks still required"
            : "ready";

  const sequenceCopyReadinessMessage =
    sequenceCopyReadinessState === "ready"
      ? "Ready. Approved sequence preset is aligned and recommended template coverage is complete."
      : sequenceCopyReadinessState === "launch checks still required"
        ? "Launch checks still required. Sequence and template dependencies look complete, but launch checks must run successfully before launch decisions."
        : sequenceCopyReadinessState === "fallback available but incomplete"
          ? `Fallback available but incomplete. Approved template fallback exists, but recommended coverage is missing for: ${templateSummary.missingRecommendedTypes.join(", ")}.`
          : sequenceCopyReadinessState === "missing recommended template coverage"
            ? `Missing recommended template coverage. Add approved templates for: ${
                templateSummary.missingRecommendedTypes.length > 0
                  ? templateSummary.missingRecommendedTypes.join(", ")
                  : "sequence-recommended template types"
              }.`
            : sequencePresetStatus.length > 0
              ? `Missing approved sequence preset. Current preset status is ${sequencePresetStatus}; approve or replace it for launch readiness.`
              : "Missing approved sequence preset. Select or create an approved sequence preset aligned to this playbook.";
  const checks = asArray(launchChecks?.checks);
  const failedChecks = checks.filter((check) => !Boolean((check as Record<string, unknown>).passed));
  const launchChecksAvailable = Boolean(launchChecks);
  const lifecycleBlockers: string[] = [];
  if (status === "DRAFT") {
    lifecycleBlockers.push("Campaign is still in DRAFT. Move to awaiting launch checks before approval flow.");
  }
  if (!launchChecksAvailable) {
    lifecycleBlockers.push("No launch-check run captured in this workspace session.");
  }
  if (failedChecks.length > 0) {
    lifecycleBlockers.push(`Launch checks report ${failedChecks.length} failing key(s). Resolve blockers, then rerun checks.`);
  }
  if (!copyReviewLaunchReady) {
    lifecycleBlockers.push("Copy review gate is unresolved. Latest review must be PASS or WARNING.");
  }

  const nextActionLabel =
    status === "DRAFT"
      ? "Move to awaiting launch checks"
      : !launchChecksAvailable
        ? "Run launch checks"
        : failedChecks.length > 0
          ? "Resolve failed checks and rerun launch checks"
          : status === "AWAITING_LAUNCH_CHECKS"
            ? "Approve campaign"
            : status === "APPROVED"
              ? "Activate campaign"
              : "Monitor lifecycle and evidence";

  const evaluationContext = asString(campaign?.evaluationWindowStatus, "");
  const freezeReason = asString(campaign?.freezeReason, "");

  const returnTo = `/admin/campaigns/${encodeURIComponent(campaignId)}/launch?stage=${encodeURIComponent(selectedStage)}&campaignId=${encodeURIComponent(campaignId)}`;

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
      {restoredNotice ? (
        <article style={{ border: "1px solid #93c5fd", background: "#eff6ff", borderRadius: 10, padding: 10 }}>
          <strong>State restored</strong>
          <p style={{ marginBottom: 0 }}>{restoredNotice}</p>
        </article>
      ) : null}

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
        <h2 style={{ marginTop: 0 }}>Stage model</h2>
        <nav aria-label="campaign-launch-stages" style={{ display: "grid", gap: 8 }}>
          {STAGES.map((stage, index) => (
            <div key={stage.key} style={{ borderTop: index ? "1px solid #f3f4f6" : "none", paddingTop: index ? 8 : 0 }}>
              <button
                type="button"
                onClick={() => setStage(stage.key)}
                style={{ padding: 0, border: "none", background: "transparent", color: selectedStage === stage.key ? "#0f172a" : "#1d4ed8", fontWeight: 700, cursor: "pointer" }}
              >
                {index + 1}. {stage.title}
              </button>
              <div>{stage.includes.join(" · ")}</div>
            </div>
          ))}
        </nav>
      </article>

      <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
        <h2 style={{ marginTop: 0 }}>Dependency bundles</h2>
        <div style={{ display: "grid", gap: 10 }}>
          <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
            <h3 style={{ marginTop: 0 }}>Strategy bundle</h3>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              <li>Playbook: {asString(playbook?.name, "(missing)")}</li>
              <li>
                Approved playbook version: {asString(playbookVersion?.versionLabel, "(missing)")} · status:{asString(playbookVersion?.status, "n/a")}
                {asString(playbookVersion?.status, "") !== "APPROVED" ? " (missing approved version)" : ""}
              </li>
              <li>
                Offer: {asString(offer?.offerName, "(missing)")} · status:{asString(offer?.status, "n/a")}
                {asString(offer?.status, "") !== "APPROVED" ? " (missing approved offer)" : ""}
              </li>
            </ul>
            <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Link href={`/admin/playbooks/new?returnTo=${encodeURIComponent(returnTo)}&stage=strategy&campaignId=${encodeURIComponent(campaignId)}`}>
                Create missing playbook
              </Link>
              <Link href={`/admin/playbooks?returnTo=${encodeURIComponent(returnTo)}&stage=strategy&campaignId=${encodeURIComponent(campaignId)}`}>Replace playbook selection</Link>
              <Link href={`/admin/offers/new?returnTo=${encodeURIComponent(returnTo)}&stage=strategy&campaignId=${encodeURIComponent(campaignId)}`}>Create missing offer</Link>
              <Link href={`/admin/offers?returnTo=${encodeURIComponent(returnTo)}&stage=strategy&campaignId=${encodeURIComponent(campaignId)}`}>Replace offer selection</Link>
            </div>
            {asString(playbookVersion?.status, "") !== "APPROVED" ? (
              <small style={{ display: "block", marginTop: 6, color: "#7f1d1d" }}>
                Missing approved playbook version. Create/approve version, then return to this workspace stage.
              </small>
            ) : null}
          </section>

          <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
            <h3 style={{ marginTop: 0 }}>Sequence & copy bundle</h3>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              <li>
                Sequence preset: {asString(sequencePreset?.name, "(missing)")} · status:{asString(sequencePreset?.status, "n/a")}
                {asString(sequencePreset?.status, "") !== "APPROVED" ? " (missing approved preset)" : ""}
              </li>
              <li>Playbook alignment: {sequencePresetPlaybookId ? (sequencePresetAligned ? "aligned" : "misaligned") : "unknown"}</li>
              <li>Step count: {sequenceStepCount}</li>
              <li>Readiness state: {sequenceCopyReadinessState}</li>
              <li>
                Template readiness: approved {templateSummary.approvedCount} / total {templateSummary.totalForPlaybook}
                {templateSummary.approvedCount === 0 ? " (missing approved templates)" : ""}
              </li>
              <li>
                Recommended template types: {templateSummary.recommendedTypes.length > 0 ? templateSummary.recommendedTypes.join(", ") : "none detected"}
              </li>
              <li>Approved template types: {templateSummary.approvedTypes.length > 0 ? templateSummary.approvedTypes.join(", ") : "none"}</li>
              <li>
                Missing recommended types: {templateSummary.missingRecommendedTypes.length > 0 ? templateSummary.missingRecommendedTypes.join(", ") : "none"}
              </li>
              <li>Fallback coverage exists: {templateSummary.fallbackCoverageExists ? "yes" : "no"}</li>
            </ul>
            <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Link href={`/admin/sequence-presets/new?returnTo=${encodeURIComponent(returnTo)}&stage=sequence-copy&campaignId=${encodeURIComponent(campaignId)}`}>
                Create missing sequence preset
              </Link>
              <Link href={`/admin/sequence-presets?returnTo=${encodeURIComponent(returnTo)}&stage=sequence-copy&campaignId=${encodeURIComponent(campaignId)}`}>
                Replace sequence preset
              </Link>
              {asString(sequencePreset?.id, "") ? (
                <Link href={`/admin/sequence-presets/${encodeURIComponent(asString(sequencePreset?.id, ""))}/edit?returnTo=${encodeURIComponent(returnTo)}&stage=sequence-copy&campaignId=${encodeURIComponent(campaignId)}`}>
                  Edit selected sequence preset
                </Link>
              ) : null}
              <Link href={`/admin/templates/new?returnTo=${encodeURIComponent(returnTo)}&stage=sequence-copy&campaignId=${encodeURIComponent(campaignId)}`}>
                Create missing template
              </Link>
            </div>
            <small style={{ display: "block", marginTop: 6, color: "#1f2937" }}>{sequenceCopyReadinessMessage}</small>
            {templateSummary.approvedCount === 0 ? (
              <small style={{ display: "block", marginTop: 6, color: "#7f1d1d" }}>
                No approved templates detected for this playbook. Create and approve template coverage, then return to this launch stage.
              </small>
            ) : null}
            {templateSummary.missingRecommendedTypes.length > 0 ? (
              <small style={{ display: "block", marginTop: 6, color: "#7f1d1d" }}>
                Missing recommended template coverage for {templateSummary.missingRecommendedTypes.join(", ")}. Create and approve these template types before launch readiness review.
              </small>
            ) : null}
          </section>
        </div>
      </article>

      <article id="readiness-command-center" style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
        <h2 style={{ marginTop: 0 }}>Readiness command center</h2>
        <p style={{ marginTop: 0 }}>Current status: {status}</p>
        <p style={{ marginTop: 0 }}>
          <strong>Next recommended action:</strong> {nextActionLabel}
        </p>

        <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
          <h3 style={{ marginTop: 0 }}>Launch blockers</h3>
          {lifecycleBlockers.length === 0 ? <p style={{ margin: 0 }}>No blockers detected from current lifecycle and launch-check signals.</p> : null}
          {lifecycleBlockers.length > 0 ? (
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {lifecycleBlockers.map((item, index) => (
                <li key={`blocker-${index}`}>{item}</li>
              ))}
            </ul>
          ) : null}
          {evaluationContext || freezeReason ? (
            <div style={{ marginTop: 8 }}>
              <strong>Evaluation / freeze context</strong>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {evaluationContext ? <li>evaluationWindowStatus: {evaluationContext}</li> : null}
                {freezeReason ? <li>freezeReason: {freezeReason}</li> : null}
              </ul>
            </div>
          ) : null}
        </section>

        <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, marginTop: 10 }}>
          <h3 style={{ marginTop: 0 }}>Copy-review gate</h3>
          <p style={{ marginTop: 0, marginBottom: 8 }}>
            State: <strong>{copyReviewState}</strong> · latest status:{" "}
            <strong>{latestCopyReviewStatus || "none"}</strong>
          </p>
          <p style={{ marginTop: 0, marginBottom: 8 }}>{copyReviewGuidance}</p>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>latest review id: {asString(latestCopyReview?.id, "n/a")}</li>
            <li>reviewedBy: {asString(latestCopyReview?.reviewedBy, "n/a")}</li>
            <li>reviewedAt: {asString(latestCopyReview?.reviewedAt, "n/a")}</li>
          </ul>
          <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link href={`/admin/campaigns/${encodeURIComponent(campaignId)}#copy-review-editor`}>Resolve now in copy-review editor</Link>
            <Link href={`/admin/campaigns/${encodeURIComponent(campaignId)}?returnTo=${encodeURIComponent(returnTo)}#copy-reviews`}>Open campaign detail copy reviews</Link>
          </div>
          {!copyReviewLaunchReady ? (
            <small style={{ display: "block", marginTop: 6, color: "#7f1d1d" }}>
              Launch checks will continue failing on copy_review_status until latest review is PASS or WARNING.
            </small>
          ) : null}
        </section>

        <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, marginTop: 10 }}>
          <h3 style={{ marginTop: 0 }}>Lifecycle actions</h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              disabled={loading || mutating}
              onClick={() => void runLifecycleAction(() => campaignsApi.moveToAwaitingLaunchChecks(campaignId), "Moved to awaiting launch checks.")}
            >
              Move to awaiting checks
            </button>
            <button type="button" disabled={loading || mutating} onClick={() => void onRunLaunchChecks()}>
              Run launch checks
            </button>
            <button type="button" disabled={loading || mutating} onClick={() => void runLifecycleAction(() => campaignsApi.approve(campaignId), "Campaign approved.")}>
              Approve campaign
            </button>
            <button type="button" disabled={loading || mutating} onClick={() => void runLifecycleAction(() => campaignsApi.activate(campaignId), "Campaign activated.")}>
              Activate campaign
            </button>
          </div>
          <small style={{ display: "block", marginTop: 6 }}>
            Additional lifecycle controls (pause, complete) remain in <Link href={`/admin/campaigns/${encodeURIComponent(campaignId)}`}>campaign detail</Link> per Step 116 scope.
          </small>
        </section>

        <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, marginTop: 10 }}>
          <h3 style={{ marginTop: 0 }}>Most recent launch-check results (current session)</h3>
          {!launchChecks ? <p style={{ margin: 0 }}>No launch checks executed in this workspace session yet.</p> : null}
          {launchChecks ? (
            <>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                <li>passed: {String(Boolean(launchChecks.passed))}</li>
                <li>campaignId: {asString(launchChecks.campaignId, campaignId)}</li>
                <li>check count: {checks.length}</li>
              </ul>
              <ul style={{ marginTop: 8, marginBottom: 0, paddingLeft: 18 }}>
                {checks.map((check, index) => (
                  <li key={`${asString((check as Record<string, unknown>).key, "check")}-${index}`}>
                    key:{asString((check as Record<string, unknown>).key, "unknown")} · passed:
                    {String(Boolean((check as Record<string, unknown>).passed))} · {asString((check as Record<string, unknown>).details, "no details")}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>

        <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link href={`/admin/campaigns/new?returnTo=${encodeURIComponent(returnTo)}&stage=${encodeURIComponent(selectedStage)}`}>Open campaign assembly form</Link>
          <Link href={`/admin/campaigns/${encodeURIComponent(campaignId)}?returnTo=${encodeURIComponent(returnTo)}`}>Open campaign detail timeline</Link>
        </div>
      </article>
    </section>
  );
}

