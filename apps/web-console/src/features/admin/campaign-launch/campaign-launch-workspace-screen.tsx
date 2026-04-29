"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import {
  createCandidateIdentificationRunsApi,
  type CandidateIdentificationRunLane,
  type CandidateIdentificationRunRecord
} from "@/features/admin/campaign-launch/api/candidate-identification-runs-api";
import { createAdminCatalogApi } from "@/features/admin/catalog/api/admin-catalog-api";
import { createOffersApi } from "@/features/admin/offers/api/offers-api";
import { asArray, asString } from "@/features/admin/shared/value-utils";
import {
  createCampaignSandboxApi,
  type CampaignSandboxLeadSourceModeValue,
  type CampaignSandboxModeValue,
  type CampaignSandboxSessionRecord
} from "@/features/admin/sandbox/api/campaign-sandbox-api";
import { createSequencePresetsApi } from "@/features/admin/sequence-presets/api/sequence-presets-api";
import { createTemplatesApi } from "@/features/admin/templates/api/templates-api";
import {
  createCampaignsApi,
  type CampaignLaunchCheckEvaluation,
  type CampaignLaunchCheckGroup,
  type CampaignLaunchChecksRecord
} from "@/features/campaigns/api/campaigns-api";
import { useApi } from "@/providers/api-provider";

const STAGES = [
  {
    key: "strategy",
    title: "Strategy",
    includes: ["Playbook", "Offer"]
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
  offerProfileId: string;
  sequencePresetId: string;
  sandboxSessionId: string;
  sandboxMode: CampaignSandboxModeValue;
  sandboxLeadSourceMode: CampaignSandboxLeadSourceModeValue;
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

function shouldShowRealSampleLimit(mode: CampaignSandboxLeadSourceModeValue) {
  return mode === "REAL_SAMPLE" || mode === "MIXED";
}

function shouldShowManualSelection(mode: CampaignSandboxLeadSourceModeValue) {
  return mode === "MANUAL_SELECTION" || mode === "MIXED";
}

function shouldShowSyntheticLeads(mode: CampaignSandboxLeadSourceModeValue) {
  return mode === "SYNTHETIC" || mode === "MIXED";
}

function parseManualContactIds(raw: string): string[] {
  return raw
    .split(/[\n,]/)
    .map((value) => value.trim())
    .filter(Boolean)
    .slice(0, 100);
}

function parseSyntheticLeads(raw: string): Record<string, unknown>[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const parsed = JSON.parse(trimmed) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error("Synthetic leads must be a JSON array.");
  }
  if (parsed.length > 100) {
    throw new Error("Synthetic leads cannot exceed 100 entries.");
  }
  const normalized = parsed.filter((entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null);
  if (normalized.length !== parsed.length) {
    throw new Error("Each synthetic lead must be a JSON object.");
  }
  return normalized;
}

export function CampaignLaunchWorkspaceScreen({ campaignId }: { campaignId: string }) {
  const api = useApi();
  const searchParams = useSearchParams();
  const campaignsApi = useMemo(() => createCampaignsApi(api), [api]);
  const catalogApi = useMemo(() => createAdminCatalogApi(api), [api]);
  const offersApi = useMemo(() => createOffersApi(api), [api]);
  const candidateIdentificationRunsApi = useMemo(() => createCandidateIdentificationRunsApi(api), [api]);
  const sandboxApi = useMemo(() => createCampaignSandboxApi(api), [api]);
  const presetsApi = useMemo(() => createSequencePresetsApi(api), [api]);
  const templatesApi = useMemo(() => createTemplatesApi(api), [api]);

  const [campaign, setCampaign] = useState<Record<string, unknown> | null>(null);
  const [launchChecks, setLaunchChecks] = useState<CampaignLaunchChecksRecord | null>(null);
  const [materializationSummary, setMaterializationSummary] = useState<Record<string, unknown> | null>(null);
  const [playbook, setPlaybook] = useState<Record<string, unknown> | null>(null);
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
  const [sandboxSessions, setSandboxSessions] = useState<CampaignSandboxSessionRecord[]>([]);
  const [selectedSandboxSessionId, setSelectedSandboxSessionId] = useState("");
  const [sandboxMode, setSandboxMode] = useState<CampaignSandboxModeValue>("IMMEDIATE");
  const [sandboxLeadSourceMode, setSandboxLeadSourceMode] = useState<CampaignSandboxLeadSourceModeValue>("REAL_SAMPLE");
  const [sandboxNotes, setSandboxNotes] = useState("");
  const [sandboxComparisonBaselineSessionId, setSandboxComparisonBaselineSessionId] = useState("");
  const [sandboxRealSampleLimit, setSandboxRealSampleLimit] = useState("10");
  const [sandboxManualContactIdsText, setSandboxManualContactIdsText] = useState("");
  const [sandboxSyntheticLeadsText, setSandboxSyntheticLeadsText] = useState("");
  const [sandboxStartReason, setSandboxStartReason] = useState("Pre-launch rehearsal run from launch workspace");
  const [candidateRuns, setCandidateRuns] = useState<CandidateIdentificationRunRecord[]>([]);
  const [candidateRunLane, setCandidateRunLane] = useState<CandidateIdentificationRunLane>("LANE_A");
  const [candidateRequestedCount, setCandidateRequestedCount] = useState("10");
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [materializing, setMaterializing] = useState(false);
  const [sandboxMutating, setSandboxMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [restoredNotice, setRestoredNotice] = useState<string | null>(null);
  const [optionalSectionExpanded, setOptionalSectionExpanded] = useState(true);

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
            offerProfileId: "",
            sequencePresetId: "",
            sandboxSessionId: "",
            sandboxMode: "IMMEDIATE",
            sandboxLeadSourceMode: "REAL_SAMPLE"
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
      setOptionalSectionExpanded(asString(detail.campaignType, "AGENCY") !== "BUSINESS");
      setMaterializationSummary(await campaignsApi.getMaterializationSummary(campaignId).catch(() => null));

      const offerProfileId = asString(detail.offerProfileId, "");
      const sequencePresetId = asString(detail.sequencePresetId, "");

      let playbookRecord: Record<string, unknown> | null = null;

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

      const sessions = await sandboxApi.listSessions({ campaignId, limit: 5 }).catch(() => []);
      setSandboxSessions(asArray(sessions));
      const runRows = await candidateIdentificationRunsApi.list({ campaignId, limit: 10 }).catch(() => []);
      setCandidateRuns(asArray(runRows));
      const latestSessionId = asString(sessions[0]?.id, "");
      setSelectedSandboxSessionId((prev) => prev || latestSessionId);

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
        offerProfileId,
        sequencePresetId,
        sandboxSessionId: selectedSandboxSessionId || latestSessionId,
        sandboxMode,
        sandboxLeadSourceMode
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load campaign launch workspace");
    } finally {
      setLoading(false);
    }
  }, [
    campaignId,
    campaignsApi,
    candidateIdentificationRunsApi,
    catalogApi,
    offersApi,
    presetsApi,
    sandboxApi,
    sandboxLeadSourceMode,
    sandboxMode,
    selectedSandboxSessionId,
    templatesApi,
    saveDraft,
    selectedStage
  ]);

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
      if (parsed.sandboxSessionId) {
        setSelectedSandboxSessionId(parsed.sandboxSessionId);
      }
      if (parsed.sandboxMode) {
        setSandboxMode(parsed.sandboxMode);
      }
      if (parsed.sandboxLeadSourceMode) {
        setSandboxLeadSourceMode(parsed.sandboxLeadSourceMode);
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

  async function onMaterializeLeadsNow() {
    setMaterializing(true);
    setError(null);
    setNotice(null);
    try {
      const summary = await campaignsApi.materializeLeadsNow(campaignId);
      setMaterializationSummary(summary);
      const checks = await campaignsApi.runLaunchChecks(campaignId);
      setLaunchChecks(checks);
      setNotice("Live lead materialization evaluated. Review lead-source readiness and lifecycle blockers below.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to materialize leads now");
    } finally {
      setMaterializing(false);
    }
  }

  async function onCreateSandboxSession() {
    setSandboxMutating(true);
    setError(null);
    setNotice(null);
    try {
      const created = await sandboxApi.createSession({
        campaignId,
        mode: sandboxMode,
        leadSourceMode: sandboxLeadSourceMode,
        notes: sandboxNotes || undefined,
        comparisonBaselineSessionId: sandboxComparisonBaselineSessionId || undefined
      });
      const createdSessionId = asString(created.id, "");
      if (!createdSessionId) {
        throw new Error("Sandbox session created without session id");
      }
      setSelectedSandboxSessionId(createdSessionId);
      saveDraft({
        sandboxSessionId: createdSessionId,
        sandboxMode,
        sandboxLeadSourceMode
      });
      setNotice(`Sandbox session created: ${createdSessionId}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create sandbox session");
    } finally {
      setSandboxMutating(false);
    }
  }

  async function onStartSandboxSession() {
    if (!selectedSandboxSessionId) {
      setError("Select or create a sandbox session first.");
      return;
    }

    setSandboxMutating(true);
    setError(null);
    setNotice(null);
    try {
      const payload: {
        realSampleLimit?: number;
        manualContactIds?: string[];
        syntheticLeads?: Record<string, unknown>[];
        startReason?: string;
      } = {
        startReason: sandboxStartReason || undefined
      };

      if (shouldShowRealSampleLimit(sandboxLeadSourceMode)) {
        const parsedLimit = Number(sandboxRealSampleLimit);
        if (!Number.isFinite(parsedLimit) || parsedLimit < 1 || parsedLimit > 50) {
          throw new Error("Real sample limit must be between 1 and 50.");
        }
        payload.realSampleLimit = Math.trunc(parsedLimit);
      }

      if (shouldShowManualSelection(sandboxLeadSourceMode)) {
        const manualContactIds = parseManualContactIds(sandboxManualContactIdsText);
        if (manualContactIds.length === 0) {
          throw new Error("Manual selection mode requires at least one contact id.");
        }
        payload.manualContactIds = manualContactIds;
      }

      if (shouldShowSyntheticLeads(sandboxLeadSourceMode)) {
        const syntheticLeads = parseSyntheticLeads(sandboxSyntheticLeadsText);
        if (syntheticLeads.length === 0) {
          throw new Error("Synthetic mode requires at least one synthetic lead object.");
        }
        payload.syntheticLeads = syntheticLeads;
      }

      const started = await sandboxApi.startSession(selectedSandboxSessionId, payload);
      setNotice(`Sandbox session started: ${asString(started.id, selectedSandboxSessionId)}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start sandbox session");
    } finally {
      setSandboxMutating(false);
    }
  }

  async function onCreateCandidateIdentificationRun() {
    setSandboxMutating(true);
    setError(null);
    setNotice(null);
    try {
      const parsedCount = Number(candidateRequestedCount);
      if (!Number.isFinite(parsedCount) || parsedCount < 1 || parsedCount > 10) {
        throw new Error("Candidate count must be between 1 and 10.");
      }

      const created = await candidateIdentificationRunsApi.create({
        campaignId,
        lane: candidateRunLane,
        requestedCandidateCount: Math.trunc(parsedCount)
      });
      setNotice(`Candidate-identification run created: ${asString(created.id, "n/a")}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create candidate-identification run");
    } finally {
      setSandboxMutating(false);
    }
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
  const checks = asArray(launchChecks?.checks) as CampaignLaunchCheckEvaluation[];
  const requiredGroups = asArray(launchChecks?.requiredGroups) as CampaignLaunchCheckGroup[];
  const optionalGroups = asArray(launchChecks?.optionalGroups) as CampaignLaunchCheckGroup[];

  const fallbackRequiredChecks = checks.filter((check) => check.tier === "REQUIRED");
  const fallbackOptionalChecks = checks.filter((check) => check.tier === "OPTIONAL");

  const requiredGroupsPrimary = requiredGroups;
  const optionalGroupsPrimary = optionalGroups;

  const dualOutputBridgeContract = launchChecks?.dualOutputBridgeContract;
  const compatibilityFallbackActive = requiredGroups.length === 0 && optionalGroups.length === 0;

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
    label: string;
  }> = [
    { category: "lead_readiness", label: "Lead Readiness" },
    { category: "message_readiness", label: "Message Readiness" },
    { category: "delivery_readiness", label: "Delivery Readiness" },
    { category: "launch_authority_readiness", label: "Launch Authority Readiness" }
  ];

  const fixedRequiredCards = fixedRequiredCardModel.map((card) => {
    const matchedGroup = sortedRequiredGroups.find((group) => group.category === card.category) ?? null;
    const failingChecks = (matchedGroup?.checks ?? []).filter((check) => !check.passed);
    const topFailingCheck = failingChecks[0] ?? null;
    const promotedOptionalContributors = (matchedGroup?.checks ?? []).filter((check) => Boolean(check.promotedFromOptional));

    const leadSelectedLane = launchChecks?.leadReadinessAggregation?.selectedLane;
    const leadLaneMode = launchChecks?.leadReadinessAggregation?.mode;
    const leadDiagnostics = launchChecks?.leadReadinessDiagnostics;
    const leadCanonicalTreatment = launchChecks?.canonicalCheckTreatmentWhenCandidateSelected;
    const leadCanonicalDiagnostics = leadDiagnostics?.canonicalFailuresWhenCandidateSelected ?? [];
    const candidateSelectedWithSecondaryCanonicalDiagnostics =
      card.category === "lead_readiness" &&
      leadSelectedLane === "candidate" &&
      leadLaneMode === "CANONICAL_OR_CANDIDATE" &&
      leadCanonicalTreatment === "hide_from_required";

    const leadChecksCandidateFirst =
      card.category === "lead_readiness" && leadSelectedLane === "candidate"
        ? [
            ...(matchedGroup?.checks ?? []).filter((check) => check.lane === "candidate"),
            ...(matchedGroup?.checks ?? []).filter((check) => check.lane !== "candidate")
          ]
        : matchedGroup?.checks ?? [];

    const leadCandidateFailingChecks =
      card.category === "lead_readiness" && leadSelectedLane === "candidate"
        ? leadChecksCandidateFirst.filter((check) => check.lane === "candidate" && !check.passed)
        : [];

    const leadCanonicalFailingChecks =
      card.category === "lead_readiness" && leadSelectedLane === "candidate"
        ? leadChecksCandidateFirst.filter((check) => check.lane === "canonical" && !check.passed)
        : [];

    const reasonByCategory: Record<string, string> = {
      lead_readiness: "No eligible contacts available yet.",
      message_readiness: "Template path is incomplete.",
      delivery_readiness: "Sending identity is not ready.",
      launch_authority_readiness: "Approval path cannot proceed until required checks pass."
    };

    const nextActionByCategory: Record<string, string> = {
      lead_readiness: "Import or materialize leads.",
      message_readiness: "Resolve template path.",
      delivery_readiness: "Fix sending identity readiness.",
      launch_authority_readiness: "Resolve required blockers and run launch checks again."
    };

    const hasBlockingFailures = failingChecks.length > 0;
    const reason =
      card.category !== "lead_readiness"
        ? hasBlockingFailures
          ? asString(topFailingCheck?.details, reasonByCategory[card.category] ?? "Required readiness has blockers.")
          : promotedOptionalContributors.length > 0
            ? "Required readiness passed; promoted optional contributors are visible in evidence."
            : "All required checks in this card are currently passing."
        : leadSelectedLane === "candidate" && leadCandidateFailingChecks.length > 0
          ? asString(leadCandidateFailingChecks[0]?.details, "Candidate lead evidence has launch blockers.")
          : leadSelectedLane === "candidate" && hasBlockingFailures
            ? "Candidate lead lane is selected, but neither lane satisfies required lead readiness."
            : leadSelectedLane === "none"
              ? "Neither canonical nor candidate lane currently satisfies required lead readiness."
              : hasBlockingFailures
                ? asString(topFailingCheck?.details, reasonByCategory[card.category] ?? "Required readiness has blockers.")
                : promotedOptionalContributors.length > 0
                  ? "Required readiness passed; promoted optional contributors are visible in evidence."
                  : "All required checks in this card are currently passing.";

    const nextAction =
      card.category !== "lead_readiness"
        ? hasBlockingFailures
          ? nextActionByCategory[card.category] ?? "Resolve blockers and rerun launch checks."
          : "Maintain readiness and rerun launch checks after dependency changes."
        : leadSelectedLane === "candidate" && leadCandidateFailingChecks.length > 0
          ? "Fix candidate lead evidence blockers (provenance, sendability, confidence, suppression/duplicates), then rerun launch checks."
          : leadSelectedLane === "candidate" && hasBlockingFailures
            ? "Resolve both candidate and canonical lead blockers, then rerun launch checks."
            : leadSelectedLane === "none"
              ? "Establish at least one passing lead-readiness lane (canonical or candidate), then rerun launch checks."
              : hasBlockingFailures
                ? nextActionByCategory[card.category] ?? "Resolve blockers and rerun launch checks."
                : "Maintain readiness and rerun launch checks after dependency changes.";

    return {
      ...card,
      group: matchedGroup,
      failed: matchedGroup?.failed ?? 0,
      passed: matchedGroup?.passed ?? 0,
      total: matchedGroup?.total ?? 0,
      checks: leadChecksCandidateFirst,
      hasData: Boolean(matchedGroup),
      groupPassed: matchedGroup ? matchedGroup.failed === 0 : false,
      reason,
      nextAction,
      promotedOptionalContributors,
      candidateSelectedWithSecondaryCanonicalDiagnostics,
      leadCanonicalFailingChecks,
      leadCanonicalDiagnostics
    };
  });

  const failedRequiredChecks = sortedRequiredGroups.flatMap((group) => group.checks.filter((check) => !check.passed));
  const failedPromotedRequiredChecks = failedRequiredChecks.filter((check) => Boolean(check.promotedFromOptional));

  const checkByKey = new Map(
    checks.map((entry) => {
      const row = entry as Record<string, unknown>;
      return [asString(row.key, ""), row] as const;
    })
  );
  const leadReadinessGroup = sortedRequiredGroups.find((group) => group.category === "lead_readiness") ?? null;
  const leadSourceCheck =
    leadReadinessGroup?.checks.find((check) => check.key === "contacts_available_via_allowed_source") ??
    (checkByKey.get("contacts_available_via_allowed_source") as CampaignLaunchCheckEvaluation | undefined) ??
    null;
  const provenanceCheck =
    leadReadinessGroup?.checks.find((check) => check.key === "lead_provenance_complete") ??
    (checkByKey.get("lead_provenance_complete") as CampaignLaunchCheckEvaluation | undefined) ??
    null;
  const sendabilityCheck =
    leadReadinessGroup?.checks.find((check) => check.key === "lead_sendability_threshold_met") ??
    (checkByKey.get("lead_sendability_threshold_met") as CampaignLaunchCheckEvaluation | undefined) ??
    null;
  const qualityCheck =
    leadReadinessGroup?.checks.find((check) => check.key === "lead_quality_threshold_met") ??
    (checkByKey.get("lead_quality_threshold_met") as CampaignLaunchCheckEvaluation | undefined) ??
    null;
  const suppressionCheck =
    leadReadinessGroup?.checks.find((check) => check.key === "lead_suppression_duplicate_checks_passed") ??
    (checkByKey.get("lead_suppression_duplicate_checks_passed") as CampaignLaunchCheckEvaluation | undefined) ??
    null;
  const materializationCompleteCheck =
    leadReadinessGroup?.checks.find((check) => check.key === "lead_materialization_complete") ??
    (checkByKey.get("lead_materialization_complete") as CampaignLaunchCheckEvaluation | undefined) ??
    null;
  const latestMaterializationRun = ((materializationSummary?.latestRun ?? null) as Record<string, unknown> | null) ?? null;
  const materializationReasonCodes = asArray(latestMaterializationRun?.reasonCodes)
    .map((value) => asString(value, ""))
    .filter(Boolean);
  const leadMaterializationReadinessState = !materializationCompleteCheck
    ? "unknown"
    : Boolean(materializationCompleteCheck.passed)
      ? "ready"
      : "blocked";
  const leadMaterializationReadinessReason = !materializationCompleteCheck
    ? "Lead readiness materialization check has not been evaluated in this workspace session."
    : asString(materializationCompleteCheck.details, "Lead readiness materialization evaluated.");
  const leadSourceReadinessState = !leadSourceCheck
    ? "unknown"
    : Boolean(leadSourceCheck.passed)
      ? "ready"
      : "blocked";
  const leadSourceReadinessMessage = !leadSourceCheck
    ? "Lead source readiness has not been evaluated in this workspace session. Run launch checks or materialize leads now."
    : asString(leadSourceCheck.details, "Lead source readiness evaluated.");
  const failedChecks = failedRequiredChecks;
  const launchChecksAvailable = Boolean(launchChecks);
  const lifecycleBlockers: string[] = [];
  if (status === "DRAFT") {
    lifecycleBlockers.push("Campaign is still in DRAFT. Move to awaiting launch checks before approval flow.");
  }
  if (!launchChecksAvailable) {
    lifecycleBlockers.push("No launch-check run captured in this workspace session.");
  }
  if (failedChecks.length > 0) {
    lifecycleBlockers.push(`Required readiness has ${failedChecks.length} failing check(s). Resolve blockers, then rerun checks.`);
  }
  if (failedPromotedRequiredChecks.length > 0) {
    lifecycleBlockers.push(
      `Policy-promoted optional checks are failing: ${failedPromotedRequiredChecks.map((check) => check.key).join(", ")}.`
    );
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
          ? "Resolve required blockers and rerun launch checks"
          : status === "AWAITING_LAUNCH_CHECKS"
            ? "Approve campaign"
            : status === "APPROVED"
              ? "Activate campaign"
              : "Monitor lifecycle and evidence";

  const evaluationContext = asString(campaign?.evaluationWindowStatus, "");
  const freezeReason = asString(campaign?.freezeReason, "");
  const campaignType = asString(campaign?.campaignType, "AGENCY");
  const isBusinessCampaign = campaignType === "BUSINESS";
  const sandboxCreateLabel = isBusinessCampaign ? "Create quick rehearsal session" : "Create governance rehearsal session";
  const sandboxStartLabel = isBusinessCampaign ? "Start quick sandbox run" : "Start governance sandbox run";
  const sandboxGuidanceTitle = isBusinessCampaign
    ? "BUSINESS sandbox guidance"
    : "AGENCY sandbox guidance";
  const sandboxGuidanceBody = isBusinessCampaign
    ? "Use sandbox for quick rehearsal of lead/copy/materialization outcomes with minimal-input workflow. Optional governance detail can remain collapsed unless troubleshooting requires expansion."
    : "Use sandbox for governance-visible rehearsal with stronger client-context QA traceability. Review optional/promoted evidence and materialization context before live lifecycle transitions.";
  const sandboxStartReasonSuggestion = isBusinessCampaign
    ? "Quick pre-launch rehearsal for business minimal-input campaign"
    : "Governance-focused rehearsal for agency campaign with client-facing QA visibility";

  const returnTo = `/admin/campaigns/${encodeURIComponent(campaignId)}/launch?stage=${encodeURIComponent(selectedStage)}&campaignId=${encodeURIComponent(campaignId)}`;
  const selectedSandboxSession = sandboxSessions.find((row) => asString(row.id, "") === selectedSandboxSessionId) ?? null;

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
          <h3 style={{ marginTop: 0 }}>Lead source readiness</h3>
          <p style={{ marginTop: 0, marginBottom: 8 }}>
            State: <strong>{leadSourceReadinessState}</strong>
          </p>
          <p style={{ marginTop: 0, marginBottom: 8 }}>{leadSourceReadinessMessage}</p>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>contacts_available_via_allowed_source: {String(Boolean(leadSourceCheck?.passed))}</li>
            <li>lead_provenance_complete: {String(Boolean(provenanceCheck?.passed))}</li>
            <li>lead_sendability_threshold_met: {String(Boolean(sendabilityCheck?.passed))}</li>
            <li>lead_quality_threshold_met: {String(Boolean(qualityCheck?.passed))}</li>
            <li>lead_suppression_duplicate_checks_passed: {String(Boolean(suppressionCheck?.passed))}</li>
            <li>lead_materialization_complete: {String(Boolean(materializationCompleteCheck?.passed))}</li>
          </ul>
          <div style={{ marginTop: 8, display: "grid", gap: 4 }}>
            <small>
              Lead readiness materialization state: <strong>{leadMaterializationReadinessState}</strong> · reason: {leadMaterializationReadinessReason}
            </small>
            <small>
              Latest live materialization run: {asString(latestMaterializationRun?.materializationRunId, "none")} · status:{" "}
              {asString(latestMaterializationRun?.materializationStatus, "n/a")}
            </small>
            <small>
              Lead readiness materialization reason codes: {materializationReasonCodes.length > 0 ? materializationReasonCodes.join(", ") : "none"}
            </small>
            <small>
              Sandbox materialization findings are advisory evidence for lead readiness; live launch approval/activation remains policy-gated via lifecycle authority.
            </small>
          </div>
          <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" disabled={loading || materializing} onClick={() => void onMaterializeLeadsNow()}>
              {materializing ? "Materializing…" : "Materialize leads now"}
            </button>
            <button type="button" disabled={loading || mutating} onClick={() => void onRunLaunchChecks()}>
              Re-evaluate launch checks
            </button>
          </div>
        </section>

        <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, marginTop: 10 }}>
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
          <small style={{ display: "block", marginTop: 6 }}>
            Materialization actions inform readiness but do not replace lifecycle authority for approve/activate transitions.
          </small>
        </section>

        <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, marginTop: 10 }}>
          <h3 style={{ marginTop: 0 }}>Candidate-identification run (optional)</h3>
          <article style={{ border: "1px solid #bbf7d0", background: "#f0fdf4", borderRadius: 8, padding: 10, marginBottom: 10 }}>
            <strong>Isolated advisory surface</strong>
            <div style={{ marginTop: 4 }}>
              Runs are capped to 10 candidates and remain isolated from runtime/artifact-write paths used by launch execution.
            </div>
          </article>
          <div style={{ display: "grid", gap: 8, marginBottom: 10 }}>
            <label>
              Lane
              <select value={candidateRunLane} onChange={(event) => setCandidateRunLane(event.target.value as CandidateIdentificationRunLane)}>
                <option value="LANE_A">LANE_A</option>
                <option value="LANE_B">LANE_B</option>
              </select>
            </label>
            <label>
              Requested candidate count (1-10)
              <input type="number" min={1} max={10} value={candidateRequestedCount} onChange={(event) => setCandidateRequestedCount(event.target.value)} />
            </label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" disabled={loading || sandboxMutating} onClick={() => void onCreateCandidateIdentificationRun()}>
                {sandboxMutating ? "Creating…" : "Create candidate-identification run"}
              </button>
            </div>
            <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
              <h4 style={{ marginTop: 0 }}>Recent candidate-identification runs</h4>
              {candidateRuns.length === 0 ? <p style={{ margin: 0 }}>No candidate-identification runs yet for this campaign.</p> : null}
              {candidateRuns.length > 0 ? (
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {candidateRuns.map((run, index) => (
                    <li key={asString(run.id, `candidate-run-${index}`)}>
                      {asString(run.id, "n/a")} · lane:{asString(run.lane, "n/a")} · status:{asString(run.status, "n/a")} · limit:
                      {asString(run.effectiveCandidateLimit, "n/a")} · runtimeWrites:{asString(run.runtimeWriteCount, "0")} · artifactWrites:
                      {asString(run.artifactStoreWriteCount, "0")}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          </div>

          <h4 style={{ marginTop: 12 }}>Sandbox rehearsal (read-only compatibility)</h4>
          <article style={{ border: "1px solid #f59e0b", background: "#fffbeb", borderRadius: 8, padding: 10, marginBottom: 10 }}>
            <strong>Sandbox only — no live dispatch</strong>
            <div style={{ marginTop: 4 }}>
              Sandbox signoff does not activate campaign. Approve/Activate still require real launch checks.
            </div>
          </article>
          <article style={{ border: "1px solid #dbeafe", background: "#eff6ff", borderRadius: 8, padding: 10, marginBottom: 10 }}>
            <strong>{sandboxGuidanceTitle}</strong>
            <div style={{ marginTop: 4 }}>{sandboxGuidanceBody}</div>
            <small style={{ display: "block", marginTop: 6 }}>
              Presentation differs by campaign type, but sandbox authority remains advisory/no-dispatch for both BUSINESS and AGENCY campaigns.
            </small>
          </article>

          <div style={{ display: "grid", gap: 8 }}>
            <label>
              Sandbox mode
              <select
                value={sandboxMode}
                onChange={(event) => {
                  const next = event.target.value as CampaignSandboxModeValue;
                  setSandboxMode(next);
                  saveDraft({ sandboxMode: next });
                }}
                disabled={loading || sandboxMutating}
              >
                <option value="IMMEDIATE">IMMEDIATE</option>
                <option value="ACCELERATED">ACCELERATED</option>
                <option value="STEP_THROUGH">STEP_THROUGH</option>
              </select>
            </label>

            <label>
              Lead source mode
              <select
                value={sandboxLeadSourceMode}
                onChange={(event) => {
                  const next = event.target.value as CampaignSandboxLeadSourceModeValue;
                  setSandboxLeadSourceMode(next);
                  saveDraft({ sandboxLeadSourceMode: next });
                }}
                disabled={loading || sandboxMutating}
              >
                <option value="REAL_SAMPLE">REAL_SAMPLE</option>
                <option value="SYNTHETIC">SYNTHETIC</option>
                <option value="MANUAL_SELECTION">MANUAL_SELECTION</option>
                <option value="MIXED">MIXED</option>
              </select>
            </label>

            <label>
              Notes (optional)
              <textarea value={sandboxNotes} onChange={(event) => setSandboxNotes(event.target.value)} rows={2} disabled={loading || sandboxMutating} />
            </label>

            <label>
              Comparison baseline session id (optional)
              <input
                value={sandboxComparisonBaselineSessionId}
                onChange={(event) => setSandboxComparisonBaselineSessionId(event.target.value)}
                disabled={loading || sandboxMutating}
              />
            </label>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" disabled={loading || sandboxMutating} onClick={() => void onCreateSandboxSession()}>
                {sandboxMutating ? "Creating…" : sandboxCreateLabel}
              </button>
            </div>

            <label>
              Session
              <select
                value={selectedSandboxSessionId}
                onChange={(event) => {
                  const next = event.target.value;
                  setSelectedSandboxSessionId(next);
                  saveDraft({ sandboxSessionId: next });
                }}
                disabled={loading || sandboxMutating}
              >
                <option value="">Select session</option>
                {sandboxSessions.map((session, index) => (
                  <option key={asString(session.id, `sandbox-session-${index}`)} value={asString(session.id, "")}>{`${asString(session.id, "n/a")} · status:${asString(session.status, "n/a")}`}</option>
                ))}
              </select>
            </label>

            {shouldShowRealSampleLimit(sandboxLeadSourceMode) ? (
              <label>
                Real sample limit (1-50)
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={sandboxRealSampleLimit}
                  onChange={(event) => setSandboxRealSampleLimit(event.target.value)}
                  disabled={loading || sandboxMutating}
                />
              </label>
            ) : null}

            {shouldShowManualSelection(sandboxLeadSourceMode) ? (
              <label>
                Manual contact ids (comma or newline separated)
                <textarea
                  value={sandboxManualContactIdsText}
                  onChange={(event) => setSandboxManualContactIdsText(event.target.value)}
                  rows={3}
                  disabled={loading || sandboxMutating}
                />
              </label>
            ) : null}

            {shouldShowSyntheticLeads(sandboxLeadSourceMode) ? (
              <label>
                Synthetic leads (JSON array)
                <textarea
                  value={sandboxSyntheticLeadsText}
                  onChange={(event) => setSandboxSyntheticLeadsText(event.target.value)}
                  rows={6}
                  disabled={loading || sandboxMutating}
                />
              </label>
            ) : null}

            <label>
              Start reason (optional)
              <input value={sandboxStartReason} onChange={(event) => setSandboxStartReason(event.target.value)} disabled={loading || sandboxMutating} />
            </label>
            <small style={{ display: "block", color: "#475569" }}>Suggested: {sandboxStartReasonSuggestion}</small>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" disabled={loading || sandboxMutating || !selectedSandboxSessionId} onClick={() => void onStartSandboxSession()}>
                {sandboxMutating ? "Starting…" : sandboxStartLabel}
              </button>
              {selectedSandboxSessionId ? (
                <Link href={`/admin/campaigns/sandbox/${encodeURIComponent(selectedSandboxSessionId)}`}>Open sandbox review</Link>
              ) : null}
            </div>

            <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
              <h4 style={{ marginTop: 0 }}>Recent sandbox sessions</h4>
              {sandboxSessions.length === 0 ? <p style={{ margin: 0 }}>No sandbox sessions yet for this campaign.</p> : null}
              {sandboxSessions.length > 0 ? (
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {sandboxSessions.map((session, index) => (
                    <li key={asString(session.id, `session-row-${index}`)}>
                      {asString(session.id, "n/a")} · status:{asString(session.status, "n/a")} · mode:{asString(session.mode, "n/a")} · leadSource:{asString(session.leadSourceMode, "n/a")}
                    </li>
                  ))}
                </ul>
              ) : null}
              {selectedSandboxSession ? (
                <small style={{ display: "block", marginTop: 6 }}>
                  Selected session status: {asString(selectedSandboxSession.status, "n/a")} · dispatchMode:{" "}
                  {asString(selectedSandboxSession.dispatchMode, "NO_DISPATCH")}
                </small>
              ) : null}
            </section>
          </div>
        </section>

        <section style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10, marginTop: 10 }}>
          <h3 style={{ marginTop: 0 }}>Most recent launch-check results (current session)</h3>
          {!launchChecks ? <p style={{ margin: 0 }}>No launch checks executed in this workspace session yet.</p> : null}
          {launchChecks ? (
            <>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                <li>required passed: {String(Boolean(launchChecks.requiredPassed ?? launchChecks.passed))}</li>
                <li>overall passed: {String(Boolean(launchChecks.passed))}</li>
                <li>campaignId: {asString(launchChecks.campaignId, campaignId)}</li>
                <li>required card count: {fixedRequiredCards.length}</li>
                <li>optional group count: {sortedOptionalGroups.length}</li>
                <li>check count: {checks.length}</li>
              </ul>

              <article style={{ border: "1px solid #dbeafe", background: "#eff6ff", borderRadius: 8, padding: 10, marginTop: 8 }}>
                <strong>Compatibility adapter status (rollout bridge)</strong>
                <div style={{ marginTop: 6 }}>
                  Grouped required/optional taxonomy is primary; legacy flat checks remain fallback-only during controlled deprecation.
                </div>
                <ul style={{ marginTop: 6, marginBottom: 0, paddingLeft: 18 }}>
                  <li>bridge contract id: {asString(dualOutputBridgeContract?.id, "launch-check-dual-output-migration-bridge.v1.5")}</li>
                  <li>preferred interpretation path: {asString(dualOutputBridgeContract?.preferredInterpretationPath, "grouped_required_optional_taxonomy")}</li>
                  <li>compatibility fallback active in this run: {String(compatibilityFallbackActive)}</li>
                  <li>
                    deprecation phase: {asString(dualOutputBridgeContract?.deprecationWindow?.phase, "controlled_rollout_compatibility_window")}
                  </li>
                </ul>
              </article>

              <section
                style={{
                  marginTop: 8,
                  border: "1px solid #fecaca",
                  background: "#fff7ed",
                  borderRadius: 10,
                  padding: 10
                }}
              >
                <h4 style={{ marginTop: 0, marginBottom: 8 }}>Required readiness (launch-critical)</h4>
                <div style={{ display: "grid", gap: 8 }}>
                  {fixedRequiredCards.map((card, index) => {
                    return (
                      <article
                        key={`${card.category}-${index}`}
                        style={{
                          border: `1px solid ${card.groupPassed ? "#16a34a" : "#dc2626"}`,
                          background: card.groupPassed ? "#f0fdf4" : "#fff1f2",
                          borderRadius: 8,
                          padding: 10
                        }}
                      >
                        <strong>{card.label}</strong> · {card.groupPassed ? "pass" : "blocker"}
                        <div style={{ marginTop: 6 }}>
                          <strong>Reason:</strong> {card.reason}
                        </div>
                        <div style={{ marginTop: 4 }}>
                          <strong>Next action:</strong> {card.nextAction}
                        </div>
                        <div style={{ marginTop: 4 }}>
                          {!card.hasData
                            ? "No category evidence captured in this workspace run."
                            : card.failed > 0
                              ? `${card.failed} failing required check(s)`
                              : "All required checks passing"}
                        </div>
                        <small style={{ display: "block", marginTop: 4, color: "#374151" }}>
                          taxonomy key: {card.category}
                        </small>
                        <details style={{ marginTop: 8 }}>
                          <summary>Evidence</summary>
                          {card.promotedOptionalContributors.length > 0 ? (
                            <p style={{ marginBottom: 8, color: "#92400e" }}>
                              Promoted optional contributors: {card.promotedOptionalContributors.map((check) => check.key).join(", ")}
                            </p>
                          ) : null}
                          <ul style={{ marginBottom: 0 }}>
                            {card.checks.length > 0 ? (
                              card.checks.map((check, checkIndex) => (
                                <li key={`${check.key}-${checkIndex}`}>
                                  {check.key} · passed:{String(Boolean(check.passed))}
                                  {check.lane ? ` · lane:${check.lane}` : ""}
                                  {check.promotedFromOptional ? " · PROMOTED REQUIRED" : ""} · {asString(check.details, "no details")}
                                  {Array.isArray(check.reasonCodes) && check.reasonCodes.length > 0
                                    ? ` · reasonCodes:${check.reasonCodes.join(",")}`
                                    : ""}
                                </li>
                              ))
                            ) : (
                              <li>No required checks were grouped under this category in this run.</li>
                            )}
                          </ul>
                          {card.category === "lead_readiness" && card.candidateSelectedWithSecondaryCanonicalDiagnostics ? (
                            <details style={{ marginTop: 8 }}>
                              <summary>Secondary canonical diagnostics (auditability)</summary>
                              <ul style={{ marginBottom: 0 }}>
                                {card.leadCanonicalFailingChecks.length > 0
                                  ? card.leadCanonicalFailingChecks.map((check, checkIndex) => (
                                      <li key={`canonical-secondary-${check.key}-${checkIndex}`}>
                                        {check.key} · passed:{String(Boolean(check.passed))} · {asString(check.details, "no details")}
                                        {Array.isArray(check.reasonCodes) && check.reasonCodes.length > 0
                                          ? ` · reasonCodes:${check.reasonCodes.join(",")}`
                                          : ""}
                                      </li>
                                    ))
                                  : card.leadCanonicalDiagnostics.map((diagnostic, diagnosticIndex) => (
                                      <li key={`canonical-diagnostic-${diagnostic.key}-${diagnosticIndex}`}>
                                        {diagnostic.key} · {asString(diagnostic.details, "no details")}
                                        {Array.isArray(diagnostic.reasonCodes) && diagnostic.reasonCodes.length > 0
                                          ? ` · reasonCodes:${diagnostic.reasonCodes.join(",")}`
                                          : ""}
                                      </li>
                                    ))}
                                {card.leadCanonicalFailingChecks.length === 0 && card.leadCanonicalDiagnostics.length === 0 ? (
                                  <li>No secondary canonical diagnostics were emitted for this run.</li>
                                ) : null}
                              </ul>
                            </details>
                          ) : null}
                        </details>
                      </article>
                    );
                  })}
                </div>
              </section>

              <section
                style={{
                  marginTop: 10,
                  border: "1px solid #e5e7eb",
                  background: "#f8fafc",
                  borderRadius: 10,
                  padding: 10
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <h4 style={{ marginTop: 0, marginBottom: 8 }}>
                    Optional readiness groups · {campaignType === "BUSINESS" ? "collapsed by default" : "visible by default"}
                  </h4>
                  <button type="button" onClick={() => setOptionalSectionExpanded((prev) => !prev)}>
                    {optionalSectionExpanded ? "Collapse optional" : "Expand optional"}
                  </button>
                </div>
                {!optionalSectionExpanded ? (
                  <small style={{ display: "block", color: "#475569" }}>
                    Optional governance checks are hidden. Expand to inspect advisory details and any promoted-required contributors.
                  </small>
                ) : (
                  <div style={{ display: "grid", gap: 8 }}>
                    {sortedOptionalGroups.map((group, index) => {
                      const groupPassed = group.failed === 0;
                      return (
                        <article
                          key={`${group.category}-${index}`}
                          style={{
                            border: `1px solid ${groupPassed ? "#cbd5e1" : "#e2e8f0"}`,
                            background: groupPassed ? "#f8fafc" : "#fefce8",
                            borderRadius: 8,
                            padding: 10
                          }}
                        >
                          <strong>{group.category}</strong> · {groupPassed ? "healthy" : "advisory gaps"}
                          <div style={{ marginTop: 4 }}>
                            {group.failed > 0 ? `${group.failed} optional check(s) not passing` : "All optional checks passing"}
                          </div>
                          <details style={{ marginTop: 8 }}>
                            <summary>Evidence</summary>
                            <ul style={{ marginBottom: 0 }}>
                              {group.checks.map((check, checkIndex) => (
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
                )}
              </section>

              <details style={{ marginTop: 10 }}>
                <summary>Legacy flat checks (compatibility view)</summary>
                <small style={{ display: "block", marginTop: 6, color: "#475569" }}>
                  Transitional fallback-only view. Exit criteria to retire this compatibility path require grouped readiness across supported
                  consumers, lifecycle compatibility verification against grouped semantics, and no critical legacy-only dependencies.
                </small>
                <ul style={{ marginTop: 8, marginBottom: 0, paddingLeft: 18 }}>
                  {checks.map((check, index) => (
                    <li key={`${asString(check.key, "check")}-${index}`}>
                      key:{asString(check.key, "unknown")} · passed:{String(Boolean(check.passed))} · {asString(check.details, "no details")}
                    </li>
                  ))}
                </ul>
              </details>
            </>
          ) : null}
        </section>

        <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link href={`/admin/campaigns/new?returnTo=${encodeURIComponent(returnTo)}&stage=${encodeURIComponent(selectedStage)}`}>Open campaign assembly form</Link>
          <Link href={`/admin/campaigns/${encodeURIComponent(campaignId)}?returnTo=${encodeURIComponent(returnTo)}`}>Open campaign detail timeline</Link>
          {selectedSandboxSessionId ? <Link href={`/admin/campaigns/sandbox/${encodeURIComponent(selectedSandboxSessionId)}`}>Open sandbox review workspace</Link> : null}
        </div>
      </article>
    </section>
  );
}

