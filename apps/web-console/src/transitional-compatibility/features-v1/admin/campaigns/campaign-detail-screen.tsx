"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { EmptyStatePanel } from "@/components/data-ops/empty-state-panel";
import { DependencyListCard } from "@/components/detail/DependencyListCard";
import { DetailPageHeader } from "@/components/detail/DetailPageHeader";
import { NextActionPanel } from "@/components/detail/NextActionPanel";
import { RelatedObjectsPanel } from "@/components/detail/RelatedObjectsPanel";
import { ActionTimeline } from "@/components/observability/action-timeline";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { asArray, asString } from "@/features/admin/shared/value-utils";
import { createCampaignEconomicsApi, type CampaignEconomicsSnapshotRecord } from "@/features/campaign-economics/api/campaign-economics-api";
import {
  createCampaignsApi,
  type CampaignLaunchCheckEvaluation,
  type CampaignLaunchCheckGroup,
  type CampaignLaunchChecksRecord
} from "@/features/campaigns/api/campaigns-api";
import { createObservabilityApi, type TimelineEventRecord } from "@/features/observability/api/observability-api";
import { useApi } from "@/providers/api-provider";

type CampaignRecord = Record<string, unknown>;
type CompositionRunRecord = Record<string, unknown>;
type CopyReviewStatus = "PASS" | "WARNING" | "FAIL";

type CopyReviewFormState = {
  reviewStatus: CopyReviewStatus;
  templateId: string;
  notes: string;
  reviewedBy: string;
  wordCount: string;
  subjectLowercaseFlag: boolean;
  singleIdeaFlag: boolean;
  questionCtaFlag: boolean;
  genericOpeningFlag: boolean;
  multiValuePropFlag: boolean;
  lengthWarningFlag: boolean;
};

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function buildCopyReviewFormState(review?: CampaignRecord | null): CopyReviewFormState {
  return {
    reviewStatus: asString(review?.reviewStatus, "FAIL") as CopyReviewStatus,
    templateId: asString(review?.templateId, ""),
    notes: asString(review?.notes, asString(review?.reviewerNotes, "")),
    reviewedBy: asString(review?.reviewedBy, "admin"),
    wordCount: asString(review?.wordCount, ""),
    subjectLowercaseFlag: asBoolean(review?.subjectLowercaseFlag, false),
    singleIdeaFlag: asBoolean(review?.singleIdeaFlag, false),
    questionCtaFlag: asBoolean(review?.questionCtaFlag, false),
    genericOpeningFlag: asBoolean(review?.genericOpeningFlag, false),
    multiValuePropFlag: asBoolean(review?.multiValuePropFlag, false),
    lengthWarningFlag: asBoolean(review?.lengthWarningFlag, false)
  };
}

export function CampaignDetailScreen({ campaignId }: { campaignId: string }) {
  const api = useApi();
  const campaignsApi = useMemo(() => createCampaignsApi(api), [api]);
  const economicsApi = useMemo(() => createCampaignEconomicsApi(api), [api]);
  const observabilityApi = useMemo(() => createObservabilityApi(api), [api]);

  const [campaign, setCampaign] = useState<CampaignRecord | null>(null);
  const [evaluationWindow, setEvaluationWindow] = useState<CampaignRecord | null>(null);
  const [copyReviews, setCopyReviews] = useState<CampaignRecord[]>([]);
  const [economicsSnapshots, setEconomicsSnapshots] = useState<CampaignEconomicsSnapshotRecord[]>([]);
  const [lastLaunchChecks, setLastLaunchChecks] = useState<CampaignLaunchChecksRecord | null>(null);
  const [compositionRuns, setCompositionRuns] = useState<CompositionRunRecord[]>([]);

  const [campaignName, setCampaignName] = useState("");
  const [campaignType, setCampaignType] = useState<"BUSINESS" | "AGENCY">("AGENCY");
  const [clientBindingInput, setClientBindingInput] = useState("");
  const [icpSummary, setIcpSummary] = useState("");
  const [handoffType, setHandoffType] = useState("");
  const [launchHypothesis, setLaunchHypothesis] = useState("");
  const [successMetricDefinition, setSuccessMetricDefinition] = useState("");
  const [copyReviewForm, setCopyReviewForm] = useState<CopyReviewFormState>(buildCopyReviewFormState(null));
  const [businessAdvancedOverridesEnabled, setBusinessAdvancedOverridesEnabled] = useState(false);
  const [overrideClientProfileId, setOverrideClientProfileId] = useState("");
  const [overridePlaybookVersionId, setOverridePlaybookVersionId] = useState("");
  const [overrideOfferProfileId, setOverrideOfferProfileId] = useState("");
  const [overrideSequencePresetId, setOverrideSequencePresetId] = useState("");

  const [overrideReason, setOverrideReason] = useState("Manual override during active evaluation window");
  const [reviewedBy, setReviewedBy] = useState("admin-control-panel");

  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [guidance, setGuidance] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<MutationEvidence | null>(null);
  const [timeline, setTimeline] = useState<TimelineEventRecord[]>([]);
  const [timelineError, setTimelineError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [detail, window, reviews, runs] = await Promise.all([
        campaignsApi.get(campaignId),
        campaignsApi.getEvaluationWindow(campaignId).catch(() => null),
        campaignsApi.listCopyReviews(campaignId),
        api<CompositionRunRecord[]>(
          `/outbound-composition/runs?campaignId=${encodeURIComponent(campaignId)}&limit=10`
        ).catch(() => [])
      ]);

      const economics = await economicsApi.listByCampaign(campaignId, 5).catch(() => []);

      setCampaign(detail);
      setEvaluationWindow(window as CampaignRecord | null);
      setCopyReviews(reviews);
      const latestReview = asArray(reviews)[0] as CampaignRecord | undefined;
      setCopyReviewForm(buildCopyReviewFormState(latestReview ?? null));
      setCompositionRuns(asArray(runs));
      setEconomicsSnapshots(economics);
      setCampaignName(asString(detail.campaignName, ""));
      setCampaignType((asString(detail.campaignType, "AGENCY") as "BUSINESS" | "AGENCY") ?? "AGENCY");
      setClientBindingInput(asString(detail.clientId, ""));
      setIcpSummary(asString(detail.icpSummary, ""));
      setHandoffType(asString(detail.handoffType, ""));
      setLaunchHypothesis(asString(detail.launchHypothesis, ""));
      setSuccessMetricDefinition(asString(detail.successMetricDefinition, ""));
      setOverrideClientProfileId(asString(detail.clientProfileId, ""));
      setOverridePlaybookVersionId(asString(detail.playbookVersionId, ""));
      setOverrideOfferProfileId(asString(detail.offerProfileId, ""));
      setOverrideSequencePresetId(asString(detail.sequencePresetId, ""));

      const timelineRows = await observabilityApi.timeline({
        entityType: "campaign",
        entityId: campaignId,
        limit: 30
      });
      setTimeline(timelineRows);
      setTimelineError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load campaign detail");
      setTimelineError(err instanceof Error ? err.message : "Failed to load action timeline");
    } finally {
      setLoading(false);
    }
  }, [api, campaignId, campaignsApi, economicsApi, observabilityApi]);

  const latestEconomics = economicsSnapshots[0] ?? null;
  const latestCopyReview = (copyReviews[0] ?? null) as CampaignRecord | null;
  const latestCopyReviewStatus = asString(latestCopyReview?.reviewStatus, "");
  const hasLaunchableCopyReview = latestCopyReviewStatus === "PASS" || latestCopyReviewStatus === "WARNING";
  const copyReviewDependencyDetails =
    !latestCopyReview
      ? "No review record"
      : hasLaunchableCopyReview
        ? `Latest status ${latestCopyReviewStatus}`
        : `Latest status ${latestCopyReviewStatus || "unknown"} blocks launch checks`;

  const status = asString(campaign?.status, "UNKNOWN");
  const campaignTemplateSet = asRecord(campaign?.templateSet);
  const assemblyProvenance = asRecord(campaignTemplateSet.assemblyProvenance);
  const assemblyComponents = asRecord(assemblyProvenance.components);
  const assemblySource = asString(assemblyProvenance.assemblySource, "");
  const provenanceBadge =
    assemblySource === "AUTO_DEFAULT" ? "Auto-bound" : assemblySource === "EXPLICIT_OVERRIDE" ? "Overridden" : "Mixed";

  const componentClientProfile = asRecord(assemblyComponents.clientProfileId);
  const componentPlaybookVersion = asRecord(assemblyComponents.playbookVersionId);
  const componentOfferProfile = asRecord(assemblyComponents.offerProfileId);
  const componentSequencePreset = asRecord(assemblyComponents.sequencePresetId);

  const resolvedDefaultsSnapshot = asRecord(assemblyProvenance.resolvedDefaultsSnapshot);
  const checks = asArray(lastLaunchChecks?.checks) as CampaignLaunchCheckEvaluation[];
  const requiredGroups = asArray(lastLaunchChecks?.requiredGroups) as CampaignLaunchCheckGroup[];
  const optionalGroups = asArray(lastLaunchChecks?.optionalGroups) as CampaignLaunchCheckGroup[];

  const fallbackRequiredChecks = checks.filter((check) => check.tier === "REQUIRED");
  const fallbackOptionalChecks = checks.filter((check) => check.tier === "OPTIONAL");

  const requiredGroupsPrimary =
    requiredGroups.length > 0
      ? requiredGroups
      : fallbackRequiredChecks.length > 0
        ? [
            {
              category: "launch_authority_readiness",
              tier: "REQUIRED",
              total: fallbackRequiredChecks.length,
              passed: fallbackRequiredChecks.filter((check) => check.passed).length,
              failed: fallbackRequiredChecks.filter((check) => !check.passed).length,
              checks: fallbackRequiredChecks
            }
          ]
        : [];

  const optionalGroupsPrimary =
    optionalGroups.length > 0
      ? optionalGroups
      : fallbackOptionalChecks.length > 0
        ? [
            {
              category: "optimization_signals",
              tier: "OPTIONAL",
              total: fallbackOptionalChecks.length,
              passed: fallbackOptionalChecks.filter((check) => check.passed).length,
              failed: fallbackOptionalChecks.filter((check) => !check.passed).length,
              checks: fallbackOptionalChecks
            }
          ]
        : [];

  const dualOutputBridgeContract = lastLaunchChecks?.dualOutputBridgeContract;
  const compatibilityFallbackActive =
    (requiredGroups.length === 0 && fallbackRequiredChecks.length > 0) ||
    (optionalGroups.length === 0 && fallbackOptionalChecks.length > 0);

  const requiredCategoryOrder = ["lead_readiness", "message_readiness", "delivery_readiness", "launch_authority_readiness"];
  const optionalCategoryOrder = [
    "strategy_governance",
    "copy_governance",
    "playbook_governance",
    "preset_governance",
    "offer_governance",
    "optimization_signals"
  ];

  const sortedRequiredGroups = [...requiredGroupsPrimary].sort(
    (a, b) => requiredCategoryOrder.indexOf(a.category) - requiredCategoryOrder.indexOf(b.category)
  );
  const sortedOptionalGroups = [...optionalGroupsPrimary].sort(
    (a, b) => optionalCategoryOrder.indexOf(a.category) - optionalCategoryOrder.indexOf(b.category)
  );

  const fixedRequiredCardModel: Array<{
    category: CampaignLaunchCheckGroup["category"];
    title: string;
  }> = [
    { category: "lead_readiness", title: "Lead Readiness" },
    { category: "message_readiness", title: "Message Readiness" },
    { category: "delivery_readiness", title: "Delivery Readiness" },
    { category: "launch_authority_readiness", title: "Launch Authority Readiness" }
  ];

  const fixedRequiredCards = fixedRequiredCardModel.map((card) => {
    const matchedGroup = sortedRequiredGroups.find((group) => group.category === card.category) ?? null;
    const failingChecks = (matchedGroup?.checks ?? []).filter((check) => !check.passed);
    const hasBlockingFailures = failingChecks.length > 0;
    const topFailingCheck = failingChecks[0] ?? null;
    const promotedOptionalContributors = (matchedGroup?.checks ?? []).filter((check) => Boolean(check.promotedFromOptional));

    const reasonByCategory: Record<string, string> = {
      lead_readiness: "Lead readiness is blocked or pending due to materialization/source quality evidence.",
      message_readiness: "Message governance and review readiness are not yet passing.",
      delivery_readiness: "Delivery dependencies are not yet passing.",
      launch_authority_readiness: "Lifecycle authority checks are not yet passing."
    };
    const nextActionByCategory: Record<string, string> = {
      lead_readiness: "Resolve lead readiness materialization/source blockers and rerun launch checks.",
      message_readiness: "Resolve copy/review blockers and rerun launch checks.",
      delivery_readiness: "Resolve sendability/template blockers and rerun launch checks.",
      launch_authority_readiness: "Resolve lifecycle blockers and rerun launch checks."
    };

    const reason = hasBlockingFailures
      ? asString(topFailingCheck?.details, reasonByCategory[card.category] ?? "Required readiness has blockers.")
      : promotedOptionalContributors.length > 0
        ? "Required readiness passed; promoted optional contributors are visible in evidence."
        : "All required checks for this card are passing.";

    const nextAction = hasBlockingFailures
      ? nextActionByCategory[card.category] ?? "Resolve blockers and rerun launch checks."
      : "Maintain readiness and rerun launch checks after dependency or policy changes.";

    return {
      ...card,
      group: matchedGroup,
      checks: matchedGroup?.checks ?? [],
      hasBlockingFailures,
      reason,
      nextAction,
      promotedOptionalContributors
    };
  });

  const failedRequiredChecks = sortedRequiredGroups.flatMap((group) => group.checks.filter((check) => !check.passed));
  const failedPromotedRequiredChecks = failedRequiredChecks.filter((check) => Boolean(check.promotedFromOptional));

  const nextAction =
    status === "DRAFT"
      ? {
          label: "Run launch checks",
          reason: "Campaign must pass launch checks before approval and activation.",
          href: "#lifecycle-controls",
          blocked: false
        }
      : status === "AWAITING_LAUNCH_CHECKS"
        ? {
            label: "Approve campaign",
            reason: "Launch checks should be reviewed and approved for activation.",
            href: "#lifecycle-controls",
            blocked: false
          }
        : status === "APPROVED"
          ? {
              label: "Activate campaign",
              reason: "Campaign is approved and ready for activation.",
              href: "#lifecycle-controls",
              blocked: false
            }
          : {
              label: "Review campaign timeline",
              reason: "Monitor runtime activity and operational evidence.",
              href: "#campaign-timeline",
              blocked: false
            };

  const relatedObjects = [
    {
      type: "Offer",
      label: asString(campaign?.offerProfileId, "Open offers"),
      href: "/admin/offers",
      status: "Offer linkage"
    },
    {
      type: "Sequence preset",
      label: asString(campaign?.sequencePresetId, "Open sequence presets"),
      href: "/admin/sequence-presets",
      status: "Preset linkage"
    },
    {
      type: "Enrollments",
      label: "Campaign enrollments",
      href: `/admin/sequence-enrollments?campaignId=${encodeURIComponent(campaignId)}`,
      status: "Execution objects"
    },
    {
      type: "Economics",
      label: "Campaign economics",
      href: `/admin/campaigns/${encodeURIComponent(campaignId)}/economics`,
      status: latestEconomics ? "Snapshot available" : "No snapshot"
    }
  ];

  const dependencyItems = [
    {
      id: "launch-checks",
      label: "Launch checks",
      status: lastLaunchChecks?.passed ? ("ok" as const) : ("warn" as const),
      details: lastLaunchChecks ? `passed: ${String(Boolean(lastLaunchChecks.passed))}` : "Not run in this session",
      href: "#lifecycle-controls"
    },
    {
      id: "copy-reviews",
      label: "Copy reviews",
      status: hasLaunchableCopyReview ? ("ok" as const) : ("warn" as const),
      details: `${copyReviews.length} review record(s) · ${copyReviewDependencyDetails}`,
      href: "#copy-reviews"
    },
    {
      id: "composition-runs",
      label: "Composition runs",
      status: compositionRuns.length > 0 ? ("ok" as const) : ("info" as const),
      details: `${compositionRuns.length} recent run(s)`,
      href: "#composition-runs"
    }
  ];

  useEffect(() => {
    void load();
  }, [load]);

  async function runMutation(action: () => Promise<unknown>, successMessage: string) {
    if (mutating) return;
    setMutating(true);
    setError(null);
    setNotice(null);
    setGuidance(null);
    setEvidence(null);
    try {
      const result = await action();
      setNotice(successMessage);
      setGuidance("Action accepted. Use timeline + references to verify downstream transitions.");
      setEvidence(getMutationEvidence(result));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Mutation failed");
      setGuidance("Action failed or dependency is degraded. Retry and use request/event references for troubleshooting.");
      setEvidence(getMutationEvidence(undefined, err));
    } finally {
      setMutating(false);
    }
  }

  async function onUpdateCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const toOptionalId = (value: string) => {
      const next = value.trim();
      return next.length > 0 ? next : undefined;
    };

    const advancedOverrides =
      campaignType === "BUSINESS" && businessAdvancedOverridesEnabled
        ? {
            clientProfileId: toOptionalId(overrideClientProfileId),
            playbookVersionId: toOptionalId(overridePlaybookVersionId),
            offerProfileId: toOptionalId(overrideOfferProfileId),
            sequencePresetId: toOptionalId(overrideSequencePresetId)
          }
        : undefined;

    await runMutation(
      () =>
        campaignsApi.update(campaignId, {
          campaignName,
          campaignType,
          clientId: campaignType === "AGENCY" ? clientBindingInput || null : null,
          autoBindDefaults: campaignType === "BUSINESS",
          advancedOverrides,
          icpSummary,
          handoffType,
          launchHypothesis: launchHypothesis || undefined,
          successMetricDefinition: successMetricDefinition || undefined,
          icpDefinition: { summary: icpSummary }
        }),
      "Campaign updated."
    );
  }

  async function createCopyReview() {
    await runMutation(
      () =>
        campaignsApi.createCopyReview({
          campaignId,
          reviewStatus: copyReviewForm.reviewStatus,
          templateId: copyReviewForm.templateId || undefined,
          notes: copyReviewForm.notes || undefined,
          reviewedBy: copyReviewForm.reviewedBy || undefined,
          wordCount: copyReviewForm.wordCount ? Number(copyReviewForm.wordCount) : undefined,
          subjectLowercaseFlag: copyReviewForm.subjectLowercaseFlag,
          singleIdeaFlag: copyReviewForm.singleIdeaFlag,
          questionCtaFlag: copyReviewForm.questionCtaFlag,
          genericOpeningFlag: copyReviewForm.genericOpeningFlag,
          multiValuePropFlag: copyReviewForm.multiValuePropFlag,
          lengthWarningFlag: copyReviewForm.lengthWarningFlag
        }),
      "Copy review record created. Rerun launch checks to refresh the copy-review gate."
    );
  }

  async function updateLatestCopyReview() {
    const latestId = asString(latestCopyReview?.id, "");
    if (!latestId) {
      setError("No copy review exists yet. Create one first.");
      setGuidance("Create a copy review with PASS or WARNING status, then rerun launch checks.");
      return;
    }

    await runMutation(
      () =>
        campaignsApi.updateCopyReview(latestId, {
          reviewStatus: copyReviewForm.reviewStatus,
          templateId: copyReviewForm.templateId || undefined,
          notes: copyReviewForm.notes || undefined,
          reviewedBy: copyReviewForm.reviewedBy || undefined,
          wordCount: copyReviewForm.wordCount ? Number(copyReviewForm.wordCount) : undefined,
          subjectLowercaseFlag: copyReviewForm.subjectLowercaseFlag,
          singleIdeaFlag: copyReviewForm.singleIdeaFlag,
          questionCtaFlag: copyReviewForm.questionCtaFlag,
          genericOpeningFlag: copyReviewForm.genericOpeningFlag,
          multiValuePropFlag: copyReviewForm.multiValuePropFlag,
          lengthWarningFlag: copyReviewForm.lengthWarningFlag
        }),
      "Latest copy review updated. Rerun launch checks to confirm gate status."
    );
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <DetailPageHeader
        title={asString(campaign?.campaignName, "Campaign detail")}
        objectLabel="Campaign"
        statuses={[status, `handoff:${asString(campaign?.handoffType, "n/a")}`]}
        parentContext={[{ label: "campaignId", value: campaignId, href: "/admin/campaigns" }]}
        primaryAction={<Link href={`/admin/campaigns/${encodeURIComponent(campaignId)}/launch`}>Launch workspace</Link>}
        secondaryActions={
          <>
            <Link href="#lifecycle-controls">Lifecycle controls</Link>
            <Link href={`/admin/campaigns/${encodeURIComponent(campaignId)}/launch?stage=readiness-launch`}>Sandbox rehearsal</Link>
            <Link href="/admin/campaigns">Back to campaigns</Link>
          </>
        }
        metadata={[
          { label: "Freeze until", value: asString(campaign?.freezeUntilAt, "n/a") },
          { label: "Launch date", value: asString(campaign?.launchDate, "n/a") },
          { label: "Updated", value: asString(campaign?.updatedAt, "n/a") }
        ]}
      />

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} guidance={guidance} evidence={evidence} />
      {loading ? <p>Loading campaign…</p> : null}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
        <NextActionPanel
          primary={nextAction}
          secondary={[
            { label: "Open enrollments", href: `/admin/sequence-enrollments?campaignId=${encodeURIComponent(campaignId)}` },
            { label: "Open economics", href: `/admin/campaigns/${encodeURIComponent(campaignId)}/economics` },
            { label: "Sandbox rehearsal", href: `/admin/campaigns/${encodeURIComponent(campaignId)}/launch?stage=readiness-launch` }
          ]}
          emptyLabel="No immediate action available."
        />
        <RelatedObjectsPanel title="Related objects" items={relatedObjects} emptyLabel="No related objects." />
        <DependencyListCard title="Dependencies" items={dependencyItems} emptyLabel="No dependency records yet." />
      </div>

      {!loading && campaign ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0 }}>Status and evidence</h2>
            <div>Campaign status: {asString(campaign.status)}</div>
            <div>Campaign type: {asString(campaign.campaignType, "n/a")}</div>
            <div>Client scope: {asString(campaign.clientId, "none")}</div>
            <div>Freeze until: {asString(campaign.freezeUntilAt, "n/a")}</div>
            <div>Launch date: {asString(campaign.launchDate, "n/a")}</div>
            <div>Client profile id: {asString(campaign.clientProfileId)}</div>
            <div>Offer profile id: {asString(campaign.offerProfileId)}</div>
            <div>Playbook version id: {asString(campaign.playbookVersionId)}</div>
            <div>Sequence preset id: {asString(campaign.sequencePresetId)}</div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href="/admin/sequence-presets">Manage sequence presets</Link>
              <Link href="/admin/templates">Manage templates</Link>
              <Link href={`/admin/sequence-enrollments?campaignId=${encodeURIComponent(campaignId)}`}>View sequence enrollments</Link>
              <Link href={`/admin/campaigns/${encodeURIComponent(campaignId)}/economics`}>Open campaign economics</Link>
              <Link href={`/admin/campaigns/${encodeURIComponent(campaignId)}/launch?stage=readiness-launch`}>Open sandbox rehearsal</Link>
            </div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Strategy component resolution</h2>
            {campaignType === "BUSINESS" ? (
              <>
                <article style={{ border: "1px solid #bfdbfe", background: "#eff6ff", borderRadius: 8, padding: 10 }}>
                  <strong>Using defaults</strong>
                  <div style={{ marginTop: 4 }}>Resolution status: {provenanceBadge}</div>
                  <div>Resolved by policy contract: {asString(assemblyProvenance.resolvedByPolicyContract, "n/a")}</div>
                  <div>Resolved at: {asString(assemblyProvenance.resolvedAt, "n/a")}</div>
                </article>

                <details>
                  <summary>Inspect resolved defaults and provenance</summary>
                  <ul style={{ marginBottom: 0, paddingLeft: 18 }}>
                    <li>
                      clientProfileId: {asString(campaign.clientProfileId, "n/a")} · source:{" "}
                      {asString(componentClientProfile.source, "n/a")}
                    </li>
                    <li>
                      playbookVersionId: {asString(campaign.playbookVersionId, "n/a")} · source:{" "}
                      {asString(componentPlaybookVersion.source, "n/a")}
                    </li>
                    <li>
                      offerProfileId: {asString(campaign.offerProfileId, "n/a")} · source: {asString(componentOfferProfile.source, "n/a")}
                    </li>
                    <li>
                      sequencePresetId: {asString(campaign.sequencePresetId, "n/a")} · source:{" "}
                      {asString(componentSequencePreset.source, "n/a")}
                    </li>
                    <li>
                      resolvedDefaultsSnapshot.clientProfileId: {asString(resolvedDefaultsSnapshot.clientProfileId, "n/a")}
                    </li>
                    <li>
                      resolvedDefaultsSnapshot.playbookVersionId: {asString(resolvedDefaultsSnapshot.playbookVersionId, "n/a")}
                    </li>
                    <li>
                      resolvedDefaultsSnapshot.offerProfileId: {asString(resolvedDefaultsSnapshot.offerProfileId, "n/a")}
                    </li>
                    <li>
                      resolvedDefaultsSnapshot.sequencePresetId: {asString(resolvedDefaultsSnapshot.sequencePresetId, "n/a")}
                    </li>
                  </ul>
                </details>
              </>
            ) : (
              <article style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
                <strong>Agency explicit assembly</strong>
                <div style={{ marginTop: 4 }}>Client scope: {asString(campaign.clientId, "n/a")}</div>
                <div>Client profile: {asString(campaign.clientProfileId, "n/a")}</div>
                <div>Offer profile: {asString(campaign.offerProfileId, "n/a")}</div>
                <div>Playbook version: {asString(campaign.playbookVersionId, "n/a")}</div>
                <div>Sequence preset: {asString(campaign.sequencePresetId, "n/a")}</div>
              </article>
            )}
          </article>

          <article id="lifecycle-controls" style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Composer configuration visibility</h2>
            <div>Composer mode policy: {asString(campaign.compositionPolicy, "TEMPLATE_ONLY")}</div>
            <div>Deterministic fallback enabled: {String(asBoolean(campaign.allowDeterministicFallback, true))}</div>
            <div>Max personalization depth: {asString(campaign.maxPersonalizationDepth, "n/a")}</div>
            <div>Copy-review requirement for premium: {String(asBoolean(campaign.requireHumanReviewForPremium, false))}</div>
            <div>
              Selected template strategy: {Array.isArray((campaign.templateSet as Record<string, unknown> | null)?.primaryTemplateIds)
                ? "campaign_primary"
                : "auto_resolution"}
            </div>
            {!!lastLaunchChecks ? (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {checks
                  .filter((check) => {
                    const key = asString(check.key);
                    return (
                      key === "composer_policy_configured" ||
                      key === "composer_template_resolution" ||
                      key === "composer_provider_ready" ||
                      key === "composer_fallback_ready"
                    );
                  })
                  .map((check, index) => (
                    <li key={`${asString(check.key, "composer-check")}-${index}`}>
                      {asString(check.key)} · passed:{String(Boolean(check.passed))} · {asString(check.details)}
                    </li>
                  ))}
              </ul>
            ) : (
              <small style={{ color: "#4b5563" }}>
                Run launch checks in this session to inspect composer readiness keys.
              </small>
            )}
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 6 }}>
            <h2 style={{ marginTop: 0 }}>Economics summary</h2>
            {!latestEconomics ? (
              <EmptyStatePanel
                state="awaiting_first_run"
                title="No economics snapshots yet"
                description="Campaign economics summary is not initialized on this campaign detail view."
                whyNow="Economics snapshots are generated from the economics surface and then reflected here as read-only summary."
                whatChangesNext="After the first persisted snapshot, latest cost and efficiency metrics appear in this panel."
                nextSteps={[
                  "Open campaign economics.",
                  "Generate a non-dry-run snapshot.",
                  "Return here to verify summary population."
                ]}
              />
            ) : null}
            {latestEconomics ? (
              <>
                <div>Latest snapshot id: {asString(latestEconomics.id, "n/a")}</div>
                <div>Period end: {asString(latestEconomics.periodEnd, "n/a")}</div>
                <div>Dry run: {String(Boolean(latestEconomics.dryRun))}</div>
                <div>Estimated total cost: {asString(latestEconomics.estimatedTotalCost, "n/a")}</div>
                <div>
                  Cost per reply / qualified / handoff: {asString(latestEconomics.estimatedCostPerReply, "n/a")} / {asString(latestEconomics.estimatedCostPerQualifiedReply, "n/a")} / {asString(latestEconomics.estimatedCostPerHandoff, "n/a")}
                </div>
              </>
            ) : null}
          </article>

          <form onSubmit={onUpdateCampaign} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Edit campaign</h2>
            <label>
              Campaign type
              <select value={campaignType} onChange={(e) => setCampaignType(e.target.value as "BUSINESS" | "AGENCY")}>
                <option value="BUSINESS">BUSINESS</option>
                <option value="AGENCY">AGENCY</option>
              </select>
            </label>
            <label>
              Client scope id (required for AGENCY)
              <input
                value={clientBindingInput}
                onChange={(e) => setClientBindingInput(e.target.value)}
                required={campaignType === "AGENCY"}
                placeholder={campaignType === "BUSINESS" ? "Not required for BUSINESS campaign" : "Client id"}
              />
              {campaignType === "BUSINESS" ? (
                <small style={{ display: "block", marginTop: 4 }}>
                  BUSINESS campaign contracts are not client-bound.
                </small>
              ) : null}
            </label>
            <label>
              Campaign name
              <input value={campaignName} onChange={(e) => setCampaignName(e.target.value)} required />
            </label>
            <label>
              ICP summary
              <textarea value={icpSummary} onChange={(e) => setIcpSummary(e.target.value)} rows={3} required />
            </label>
            <label>
              Handoff type
              <input value={handoffType} onChange={(e) => setHandoffType(e.target.value)} required />
            </label>
            <label>
              Launch hypothesis
              <textarea value={launchHypothesis} onChange={(e) => setLaunchHypothesis(e.target.value)} rows={2} />
            </label>
            <label>
              Success metric definition
              <textarea value={successMetricDefinition} onChange={(e) => setSuccessMetricDefinition(e.target.value)} rows={2} />
            </label>

            {campaignType === "BUSINESS" ? (
              <details>
                <summary>Inspect / Override strategy components (advanced)</summary>
                <div style={{ marginTop: 8, display: "grid", gap: 8 }}>
                  {!businessAdvancedOverridesEnabled ? (
                    <button
                      type="button"
                      onClick={() => setBusinessAdvancedOverridesEnabled(true)}
                      style={{ width: "fit-content" }}
                    >
                      Enable advanced overrides
                    </button>
                  ) : (
                    <small>Advanced overrides enabled for save operations on this page.</small>
                  )}

                  {businessAdvancedOverridesEnabled ? (
                    <>
                      <label>
                        Client profile override id
                        <input
                          value={overrideClientProfileId}
                          onChange={(e) => setOverrideClientProfileId(e.target.value)}
                          placeholder="client_profile_id"
                        />
                      </label>
                      <label>
                        Playbook version override id
                        <input
                          value={overridePlaybookVersionId}
                          onChange={(e) => setOverridePlaybookVersionId(e.target.value)}
                          placeholder="playbook_version_id"
                        />
                      </label>
                      <label>
                        Offer profile override id
                        <input
                          value={overrideOfferProfileId}
                          onChange={(e) => setOverrideOfferProfileId(e.target.value)}
                          placeholder="offer_profile_id"
                        />
                      </label>
                      <label>
                        Sequence preset override id
                        <input
                          value={overrideSequencePresetId}
                          onChange={(e) => setOverrideSequencePresetId(e.target.value)}
                          placeholder="sequence_preset_id"
                        />
                      </label>
                    </>
                  ) : null}
                </div>
              </details>
            ) : null}
            <button type="submit" disabled={mutating}>{mutating ? "Saving…" : "Save campaign"}</button>
          </form>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Lifecycle controls</h2>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" disabled={mutating} onClick={() => void runMutation(() => campaignsApi.moveToAwaitingLaunchChecks(campaignId), "Moved to awaiting launch checks.")}>Move to awaiting launch checks</button>
              <button
                type="button"
                disabled={mutating}
                onClick={() =>
                  void runMutation(async () => {
                    const result = await campaignsApi.runLaunchChecks(campaignId);
                    setLastLaunchChecks(result);
                  }, "Launch checks evaluated.")
                }
              >
                Run launch checks
              </button>
              <button type="button" disabled={mutating} onClick={() => void runMutation(() => campaignsApi.approve(campaignId), "Campaign approved.")}>Approve campaign</button>
              <button type="button" disabled={mutating} onClick={() => void runMutation(() => campaignsApi.activate(campaignId), "Campaign activated.")}>Activate campaign</button>
              <button type="button" disabled={mutating} onClick={() => void runMutation(() => campaignsApi.pause(campaignId), "Campaign paused.")}>Pause campaign</button>
              <button
                type="button"
                disabled={mutating}
                style={{ borderColor: "#9ca3af", color: "#374151" }}
                onClick={() => {
                  const confirmed = window.confirm(
                    "Complete campaign? This transitions lifecycle state to COMPLETED and closes active evaluation window tracking for this campaign."
                  );
                  if (!confirmed) return;
                  void runMutation(() => campaignsApi.complete(campaignId), "Campaign completed.");
                }}
              >
                Complete campaign
              </button>
            </div>
            <small style={{ color: "#4b5563" }}>
              Completion is a terminal lifecycle action for active/paused campaigns. Use only when campaign execution is intentionally finished.
            </small>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
            <h2 style={{ marginTop: 0 }}>Protected fields override</h2>
            <p style={{ margin: 0 }}>Use only during active evaluation windows.</p>
            <label>
              Override reason
              <input value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} required />
            </label>
            <label>
              Reviewed by
              <input value={reviewedBy} onChange={(e) => setReviewedBy(e.target.value)} />
            </label>
            <button
              type="button"
              disabled={mutating}
              onClick={() =>
                void runMutation(
                  () =>
                    campaignsApi.overrideProtectedFields(campaignId, {
                      overrideReason,
                      reviewedBy,
                      icpDefinition: { summary: icpSummary }
                    }),
                  "Protected fields override submitted."
                )
              }
            >
              Override protected fields
            </button>
          </article>

          <article id="copy-reviews" style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Evaluation window</h2>
            {evaluationWindow ? (
              <div style={{ display: "grid", gap: 4 }}>
                <div>windowId: {asString(evaluationWindow.id)}</div>
                <div>status: {asString(evaluationWindow.status)}</div>
                <div>startsAt: {asString(evaluationWindow.startsAt)}</div>
                <div>endsAt: {asString(evaluationWindow.endsAt)}</div>
                <div>minimumSentThreshold: {asString(evaluationWindow.minimumSentThreshold)}</div>
                <div>currentSentCount: {asString(evaluationWindow.currentSentCount)}</div>
                <div>overrideReason: {asString(evaluationWindow.overrideReason, "n/a")}</div>
              </div>
            ) : (
              <EmptyStatePanel
                state="no_data_yet"
                title="No evaluation window record yet"
                description="Evaluation window tracking has not been created or is not visible for this campaign."
                whyNow="Evaluation windows are created only when campaign lifecycle and policy checks reach evaluation phase."
                whatChangesNext="When evaluation begins, window status and thresholds will appear here automatically."
              />
            )}
          </article>

          <article id="composition-runs" style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Launch readiness cards (v1.5)</h2>
            <small style={{ display: "block", marginBottom: 8 }}>
              Consistent with launch workspace semantics: fixed required readiness cards plus optional governance groups.
            </small>
            {!lastLaunchChecks ? (
              <EmptyStatePanel
                state="awaiting_first_run"
                title="No launch-check run in this session"
                description="Composer and launch-check outcomes are not yet captured in the current session context."
                whyNow="Launch checks are explicit operator/admin actions and are not auto-run on page load."
                whatChangesNext="After running launch checks, detailed pass/fail keys populate this section."
              />
            ) : null}
            {lastLaunchChecks ? (
              <>
                <div>required passed: {String(Boolean(lastLaunchChecks.requiredPassed ?? lastLaunchChecks.passed))}</div>
                <div>overall passed: {String(Boolean(lastLaunchChecks.passed))}</div>
                {failedPromotedRequiredChecks.length > 0 ? (
                  <p style={{ marginBottom: 0, color: "#92400e" }}>
                    Promoted required checks failing: {failedPromotedRequiredChecks.map((check) => check.key).join(", ")}
                  </p>
                ) : null}

                <section style={{ marginTop: 8 }}>
                  <h3 style={{ marginTop: 0, marginBottom: 8 }}>Required readiness cards</h3>
                  <div style={{ display: "grid", gap: 8 }}>
                    {fixedRequiredCards.map((card, index) => {
                      const groupPassed = !card.hasBlockingFailures;
                      return (
                        <article
                          key={`${card.category}-${index}`}
                          style={{
                            border: `1px solid ${groupPassed ? "#86efac" : "#fca5a5"}`,
                            background: groupPassed ? "#f0fdf4" : "#fef2f2",
                            borderRadius: 8,
                            padding: 10
                          }}
                        >
                          <strong>{card.title}</strong> · {groupPassed ? "pass" : "blocker"}
                          <div style={{ marginTop: 4 }}>
                            <strong>Reason:</strong> {card.reason}
                          </div>
                          <div style={{ marginTop: 4 }}>
                            <strong>Next action:</strong> {card.nextAction}
                          </div>
                          <details style={{ marginTop: 8 }}>
                            <summary>Evidence</summary>
                            {card.promotedOptionalContributors.length > 0 ? (
                              <p style={{ marginBottom: 8, color: "#92400e" }}>
                                Promoted optional contributors (promoted from optional): {card.promotedOptionalContributors.map((check) => check.key).join(", ")}
                              </p>
                            ) : null}
                            <ul style={{ marginBottom: 0 }}>
                              {card.checks.map((check, checkIndex) => (
                                <li key={`${check.key}-${checkIndex}`}>
                                  {check.key} · passed:{String(Boolean(check.passed))}
                                  {check.promotedFromOptional ? " · PROMOTED REQUIRED" : ""} · {asString(check.details, "no details")}
                                </li>
                              ))}
                            </ul>
                          </details>
                        </article>
                      );
                    })}
                  </div>
                </section>

                <section style={{ marginTop: 10 }}>
                  <h3 style={{ marginTop: 0, marginBottom: 8 }}>Optional readiness groups</h3>
                  <small style={{ display: "block", marginBottom: 8 }}>
                    {campaignType === "BUSINESS"
                      ? "BUSINESS campaigns emphasize minimal-input launch flow; optional governance remains inspectable here and in launch workspace."
                      : "AGENCY campaigns keep optional governance highly visible for client-context operations."}
                  </small>
                  <div style={{ display: "grid", gap: 8 }}>
                    {sortedOptionalGroups.map((group, index) => {
                      const groupPassed = group.failed === 0;
                      return (
                        <article
                          key={`${group.category}-${index}`}
                          style={{
                            border: `1px solid ${groupPassed ? "#bfdbfe" : "#fde68a"}`,
                            background: groupPassed ? "#eff6ff" : "#fffbeb",
                            borderRadius: 8,
                            padding: 10
                          }}
                        >
                          <strong>{group.category}</strong> · {groupPassed ? "healthy" : "advisory gaps"}
                          <div style={{ marginTop: 4 }}>
                            <strong>Reason:</strong>{" "}
                            {group.failed > 0 ? `${group.failed} optional check(s) are not passing` : "All optional checks are passing."}
                          </div>
                          <div style={{ marginTop: 4 }}>
                            <strong>Next action:</strong>{" "}
                            {group.failed > 0
                              ? "Review advisory gaps, address what matters for this campaign, and rerun launch checks."
                              : "Continue monitoring optional governance as campaign context evolves."}
                          </div>
                          <details style={{ marginTop: 8 }}>
                            <summary>Evidence</summary>
                            <ul style={{ marginBottom: 0 }}>
                              {group.checks.map((check, checkIndex) => (
                                <li key={`${check.key}-${checkIndex}`}>
                                  {check.key} · passed:{String(Boolean(check.passed))} · {asString(check.details, "no details")}
                                </li>
                              ))}
                            </ul>
                          </details>
                        </article>
                      );
                    })}
                  </div>
                </section>

                <details style={{ marginTop: 10 }}>
                  <summary>Legacy flat checks (compatibility view)</summary>
                  <small style={{ display: "block", marginTop: 6, color: "#475569" }}>
                    Transitional fallback-only view. Grouped required/optional taxonomy is the preferred interpretation path during
                    controlled deprecation, with compatibility exit criteria required before legacy fallback retirement.
                  </small>
                  <ul style={{ marginTop: 8, marginBottom: 0, paddingLeft: 18 }}>
                    <li>bridge contract id: {asString(dualOutputBridgeContract?.id, "launch-check-dual-output-migration-bridge.v1.5")}</li>
                    <li>preferred interpretation path: {asString(dualOutputBridgeContract?.preferredInterpretationPath, "grouped_required_optional_taxonomy")}</li>
                    <li>compatibility fallback active in this run: {String(compatibilityFallbackActive)}</li>
                    <li>deprecation phase: {asString(dualOutputBridgeContract?.deprecationWindow?.phase, "controlled_rollout_compatibility_window")}</li>
                  </ul>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {checks.map((check, index) => (
                      <li key={`${asString(check.key, "check")}-${index}`}>
                        {asString(check.key)} · passed:{String(Boolean(check.passed))} · {asString(check.details)}
                      </li>
                    ))}
                  </ul>
                </details>
              </>
            ) : null}
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Copy reviews ({copyReviews.length})</h2>
            {!latestCopyReview ? (
              <p style={{ marginTop: 0, color: "#7f1d1d" }}>
                No copy review exists yet. Launch checks will fail on copy review until a record is created with status PASS or WARNING.
              </p>
            ) : null}
            {latestCopyReview && !hasLaunchableCopyReview ? (
              <p style={{ marginTop: 0, color: "#7f1d1d" }}>
                Latest copy review status is {latestCopyReviewStatus || "unknown"}. Set latest status to PASS or WARNING, then rerun launch checks.
              </p>
            ) : null}
            {latestCopyReview && hasLaunchableCopyReview ? (
              <p style={{ marginTop: 0, color: "#166534" }}>
                Latest copy review status is {latestCopyReviewStatus}. Copy-review launch gate is satisfiable; rerun launch checks to refresh session evidence.
              </p>
            ) : null}
            {copyReviews.length === 0 ? (
              <EmptyStatePanel
                state="no_data_yet"
                title="No copy review records"
                description="No copy review artifacts are currently attached to this campaign context."
                whyNow="Review records appear only after review-required flows produce and store review decisions."
                whatChangesNext="When review actions occur, this list will include reviewer status and notes."
              />
            ) : null}
            <section
              id="copy-review-editor"
              style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, marginBottom: 10, display: "grid", gap: 8 }}
            >
              <h3 style={{ marginTop: 0, marginBottom: 0 }}>Copy review editor (admin)</h3>
              <small>
                Admin-only copy review actions. Set status to PASS or WARNING for launch eligibility, then rerun launch checks from this page or launch workspace.
              </small>
              <label>
                Review status
                <select
                  value={copyReviewForm.reviewStatus}
                  onChange={(e) => setCopyReviewForm((prev) => ({ ...prev, reviewStatus: e.target.value as CopyReviewStatus }))}
                  disabled={mutating}
                >
                  <option value="PASS">PASS</option>
                  <option value="WARNING">WARNING</option>
                  <option value="FAIL">FAIL</option>
                </select>
              </label>
              <label>
                Template id (optional)
                <input
                  value={copyReviewForm.templateId}
                  onChange={(e) => setCopyReviewForm((prev) => ({ ...prev, templateId: e.target.value }))}
                  disabled={mutating}
                />
              </label>
              <label>
                Notes
                <textarea
                  value={copyReviewForm.notes}
                  onChange={(e) => setCopyReviewForm((prev) => ({ ...prev, notes: e.target.value }))}
                  rows={2}
                  disabled={mutating}
                />
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <label>
                  Reviewed by
                  <input
                    value={copyReviewForm.reviewedBy}
                    onChange={(e) => setCopyReviewForm((prev) => ({ ...prev, reviewedBy: e.target.value }))}
                    disabled={mutating}
                  />
                </label>
                <label>
                  Word count
                  <input
                    type="number"
                    min={0}
                    value={copyReviewForm.wordCount}
                    onChange={(e) => setCopyReviewForm((prev) => ({ ...prev, wordCount: e.target.value }))}
                    disabled={mutating}
                  />
                </label>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <label>
                  <input
                    type="checkbox"
                    checked={copyReviewForm.subjectLowercaseFlag}
                    onChange={(e) => setCopyReviewForm((prev) => ({ ...prev, subjectLowercaseFlag: e.target.checked }))}
                    disabled={mutating}
                  />{" "}
                  subjectLowercaseFlag
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={copyReviewForm.singleIdeaFlag}
                    onChange={(e) => setCopyReviewForm((prev) => ({ ...prev, singleIdeaFlag: e.target.checked }))}
                    disabled={mutating}
                  />{" "}
                  singleIdeaFlag
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={copyReviewForm.questionCtaFlag}
                    onChange={(e) => setCopyReviewForm((prev) => ({ ...prev, questionCtaFlag: e.target.checked }))}
                    disabled={mutating}
                  />{" "}
                  questionCtaFlag
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={copyReviewForm.genericOpeningFlag}
                    onChange={(e) => setCopyReviewForm((prev) => ({ ...prev, genericOpeningFlag: e.target.checked }))}
                    disabled={mutating}
                  />{" "}
                  genericOpeningFlag
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={copyReviewForm.multiValuePropFlag}
                    onChange={(e) => setCopyReviewForm((prev) => ({ ...prev, multiValuePropFlag: e.target.checked }))}
                    disabled={mutating}
                  />{" "}
                  multiValuePropFlag
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={copyReviewForm.lengthWarningFlag}
                    onChange={(e) => setCopyReviewForm((prev) => ({ ...prev, lengthWarningFlag: e.target.checked }))}
                    disabled={mutating}
                  />{" "}
                  lengthWarningFlag
                </label>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" disabled={mutating} onClick={() => void createCopyReview()}>
                  Create copy review
                </button>
                <button type="button" disabled={mutating || !latestCopyReview} onClick={() => void updateLatestCopyReview()}>
                  Update latest review
                </button>
                <Link href={`/admin/campaigns/${encodeURIComponent(campaignId)}/launch?stage=readiness-launch`}>Return to launch workspace</Link>
              </div>
              {latestCopyReview ? (
                <small>
                  Latest review metadata · id:{asString(latestCopyReview.id, "n/a")} · status:{asString(latestCopyReview.reviewStatus, "n/a")} · reviewedAt:
                  {asString(latestCopyReview.reviewedAt, "n/a")} · reviewedBy:{asString(latestCopyReview.reviewedBy, "n/a")}
                </small>
              ) : (
                <small>No prior review records. Create one to initialize copy-review history and launch gating evidence.</small>
              )}
            </section>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {asArray(copyReviews).map((review, index) => (
                <li key={asString(review.id, `copy-review-${index}`)}>
                  {asString(review.reviewStatus)} · {asString(review.notes, asString(review.reviewerNotes, "no notes"))} · reviewedBy:
                  {asString(review.reviewedBy, "n/a")} · reviewedAt:{asString(review.reviewedAt, "n/a")} · id:{asString(review.id)}
                </li>
              ))}
            </ul>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Recent composition runs ({compositionRuns.length})</h2>
            <p style={{ marginTop: 0 }}>
              <Link href={`/admin/composition/runs?campaignId=${encodeURIComponent(campaignId)}`}>Open composition workbench for this campaign</Link>
            </p>
            {compositionRuns.length === 0 ? (
              <EmptyStatePanel
                state="awaiting_first_run"
                title="No composition runs recorded yet"
                description="Campaign composition history has not been initialized with run records."
                whyNow="Composition runs appear after enrollment/send paths trigger composer execution."
                whatChangesNext="Once runs are executed, this panel will show mode, fallback, guardrail, and provider evidence."
              />
            ) : null}
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {asArray(compositionRuns).map((run, index) => {
                const renderedArtifact =
                  run.renderedArtifact && typeof run.renderedArtifact === "object"
                    ? (run.renderedArtifact as Record<string, unknown>)
                    : null;
                const template = run.template && typeof run.template === "object" ? (run.template as Record<string, unknown>) : null;
                return (
                  <li key={asString(run.id, `composition-run-${index}`)}>
                    status:{asString(run.status)} · mode:{asString(run.compositionMode)} · fallback:
                    {asString(run.fallbackReason, "none")} · review:{asString(run.reviewReason, "none")} · provider:
                    {asString(run.providerName, "n/a")}/{asString(run.providerModel, "n/a")} · template:
                    {asString(template?.templateName, asString(run.templateId, "n/a"))} · guardrail:
                    {asString(renderedArtifact?.guardrailOutcome, "n/a")} · created:{asString(run.createdAt, "n/a")} ·{" "}
                    <Link href={`/admin/composition/runs/${encodeURIComponent(asString(run.id, ""))}`}>open run</Link>
                  </li>
                );
              })}
            </ul>
          </article>

          {timelineError ? <p style={{ margin: 0, color: "#92400e" }}>Timeline note: {timelineError}</p> : null}
          <div id="campaign-timeline">
            <ActionTimeline title="Campaign action timeline" events={timeline} emptyMessage="No campaign events recorded yet." />
          </div>
        </>
      ) : null}
    </section>
  );
}

