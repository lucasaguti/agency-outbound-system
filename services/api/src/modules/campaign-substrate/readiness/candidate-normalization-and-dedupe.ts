import { CandidateSourceLane } from "@repo/db";
import type { NormalizedCandidateDto } from "../dto/normalized-candidate.dto";

export type CandidateValidationDecision = {
  accepted: boolean;
  status: "READY" | "REJECTED" | "SUPPRESSED";
  reasonCodes: string[];
  dedupeFingerprint?: string;
};

function normalizeText(value: string | null | undefined): string | undefined {
  const normalized = String(value ?? "")
    .trim()
    .replace(/\s+/g, " ");
  return normalized.length > 0 ? normalized : undefined;
}

function normalizeLower(value: string | null | undefined): string | undefined {
  const text = normalizeText(value);
  return text ? text.toLowerCase() : undefined;
}

export function normalizeCandidateInput(input: NormalizedCandidateDto): NormalizedCandidateDto {
  return {
    ...input,
    organizationName: normalizeText(input.organizationName),
    organizationDomain: normalizeLower(input.organizationDomain),
    organizationWebsite: normalizeText(input.organizationWebsite),
    organizationGeography: normalizeText(input.organizationGeography),
    fullName: normalizeText(input.fullName),
    roleTitle: normalizeText(input.roleTitle),
    workEmail: normalizeLower(input.workEmail),
    linkedInUrl: normalizeText(input.linkedInUrl)
  };
}

export function computeCandidateDedupeFingerprint(input: NormalizedCandidateDto): string | undefined {
  const workEmail = normalizeLower(input.workEmail);
  if (workEmail) return `email:${workEmail}`;

  const domain = normalizeLower(input.organizationDomain);
  const fullName = normalizeLower(input.fullName);
  if (domain && fullName) return `domain_name:${domain}|${fullName}`;

  const roleTitle = normalizeLower(input.roleTitle);
  if (domain && roleTitle) return `domain_role:${domain}|${roleTitle}`;

  return undefined;
}

export function validateNormalizedCandidateForInsertion(input: NormalizedCandidateDto): CandidateValidationDecision {
  const normalized = normalizeCandidateInput(input);
  const reasonCodes: string[] = [];

  const hasOrg = Boolean(normalized.organizationName || normalized.organizationDomain || normalized.organizationWebsite);
  const hasIndividual = Boolean(normalized.fullName || normalized.workEmail || normalized.linkedInUrl || normalized.roleTitle);

  if (!hasOrg) reasonCodes.push("organization_fields_missing");
  if (!hasIndividual) reasonCodes.push("individual_fields_missing");
  if (!normalized.provenanceJson || Object.keys(normalized.provenanceJson).length === 0) reasonCodes.push("missing_provenance");
  if (!normalized.sourceRunId) reasonCodes.push("missing_source_run_reference");
  if (!normalized.laneSource) reasonCodes.push("missing_lane_source");

  const fingerprint = computeCandidateDedupeFingerprint(normalized);
  if (!fingerprint) reasonCodes.push("dedupe_fingerprint_unavailable");

  const accepted = reasonCodes.length === 0;
  return {
    accepted,
    status: accepted ? "READY" : "REJECTED",
    reasonCodes,
    dedupeFingerprint: fingerprint
  };
}

export type LaneValidationInput = {
  campaignStatus?: string | null;
  laneMode?: "A" | "B" | "DUAL" | null;
  csvUploadPresent?: boolean;
  csvParseStatus?: string | null;
  discoveryConfigPresent?: boolean;
  openAiConfigured?: boolean;
  openAiWebSearchEnabled?: boolean;
};

export function validateLaneSourceReadiness(input: LaneValidationInput): { lane: CandidateSourceLane | "DUAL"; valid: boolean; reasonCodes: string[] }[] {
  const status = String(input.campaignStatus ?? "").toUpperCase();
  const parseStatus = String(input.csvParseStatus ?? "").toUpperCase();
  const parseAccepted = parseStatus.length === 0 || ["SUCCEEDED", "SUCCESS", "READY", "PARSED", "COMPLETED"].includes(parseStatus);

  const laneA: string[] = [];
  if (status !== "LAUNCHED") laneA.push("campaign_not_launched");
  if (!input.csvUploadPresent) laneA.push("lane_a_csv_upload_missing");
  if (!parseAccepted) laneA.push("lane_a_csv_parse_status_not_acceptable");

  const laneB: string[] = [];
  if (status !== "LAUNCHED") laneB.push("campaign_not_launched");
  if (!input.discoveryConfigPresent) laneB.push("lane_b_discovery_config_missing");
  if (!input.openAiConfigured) laneB.push("openai_not_configured");
  if (!input.openAiWebSearchEnabled) laneB.push("openai_web_search_not_enabled");

  const mode = input.laneMode ?? "DUAL";
  if (mode === "A") return [{ lane: CandidateSourceLane.A, valid: laneA.length === 0, reasonCodes: laneA }];
  if (mode === "B") return [{ lane: CandidateSourceLane.B, valid: laneB.length === 0, reasonCodes: laneB }];
  return [
    { lane: CandidateSourceLane.A, valid: laneA.length === 0, reasonCodes: laneA },
    { lane: CandidateSourceLane.B, valid: laneB.length === 0, reasonCodes: laneB },
    { lane: "DUAL", valid: laneA.length === 0 && laneB.length === 0, reasonCodes: [...laneA, ...laneB] }
  ];
}

