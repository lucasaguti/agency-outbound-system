import { createHash } from "node:crypto";
import type { CompositionContextEnvelope, OutboundCompositionMode } from "@repo/contracts";
import type { OutboundCompositionPromptBundle } from "./composition-provider";

type JsonLike = null | boolean | number | string | JsonLike[] | { [key: string]: JsonLike };

function normalize(value: unknown): JsonLike {
  if (value === undefined) {
    return null;
  }
  if (value === null) {
    return null;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => normalize(entry));
  }
  if (typeof value === "object") {
    const input = value as Record<string, unknown>;
    const output: Record<string, JsonLike> = {};
    for (const key of Object.keys(input).sort((a, b) => a.localeCompare(b))) {
      const current = input[key];
      if (current === undefined) {
        continue;
      }
      output[key] = normalize(current);
    }
    return output;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === "boolean" || typeof value === "string") {
    return value;
  }
  return String(value);
}

export function buildCanonicalPromptSnapshot(input: {
  mode: OutboundCompositionMode;
  envelope: CompositionContextEnvelope;
  promptBundle: OutboundCompositionPromptBundle;
  riskTriggerFlags: string[];
  approvalRequired: boolean;
}): JsonLike {
  return normalize({
    metadata: {
      promptVersion: input.promptBundle.promptVersion,
      schemaVersion: input.envelope.systemContext.schemaVersion,
      schemaName: input.promptBundle.schemaName,
      targetMode: input.mode
    },
    promptSegments: {
      developerInstructions: input.promptBundle.developerInstructions,
      userPayload: input.promptBundle.userPayload
    },
    campaignContext: input.envelope.campaignContext,
    candidateContext: {
      contactId: input.envelope.candidateContext.contactId,
      accountId: input.envelope.candidateContext.accountId,
      canonicalContact: input.envelope.candidateContext.canonicalContact,
      canonicalAccount: input.envelope.candidateContext.canonicalAccount,
      verifiedFacts: input.envelope.candidateContext.verifiedFacts,
      inferredFacts: input.envelope.candidateContext.inferredFacts,
      missingFacts: input.envelope.candidateContext.missingFacts,
      evidenceRefs: input.envelope.candidateContext.evidenceRefs,
      personalizationRichness: input.envelope.candidateContext.personalizationRichness
    },
    constraints: {
      ...input.envelope.safetyContext,
      reviewOnFailure: input.envelope.safetyContext.reviewRequiredOnFailure
    },
    outputContract: {
      schemaVersion: input.envelope.systemContext.schemaVersion,
      schemaName: input.promptBundle.schemaName
    },
    preExecution: {
      riskTriggerFlags: input.riskTriggerFlags,
      approvalRequired: input.approvalRequired
    }
  });
}

export function buildPromptSnapshotHash(input: {
  mode: OutboundCompositionMode;
  envelope: CompositionContextEnvelope;
  promptBundle: OutboundCompositionPromptBundle;
  riskTriggerFlags: string[];
  approvalRequired: boolean;
}): { promptSnapshotHash: string; canonicalJson: string } {
  const canonical = buildCanonicalPromptSnapshot(input);
  const canonicalJson = JSON.stringify(canonical);
  const promptSnapshotHash = createHash("sha256").update(canonicalJson).digest("hex");
  return {
    promptSnapshotHash,
    canonicalJson
  };
}

