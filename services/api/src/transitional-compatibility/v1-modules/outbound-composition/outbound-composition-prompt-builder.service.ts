import { Injectable } from "@nestjs/common";
import type { CompositionContextEnvelope, OutboundCompositionMode } from "@repo/contracts";
import type { OutboundCompositionPromptBundle } from "./composition-provider";

@Injectable()
export class OutboundCompositionPromptBuilder {
  private readonly promptVersion = "step65.outbound-composition.v1";
  private readonly schemaName = "outbound_composition_message_v1";

  build(input: {
    mode: OutboundCompositionMode;
    envelope: CompositionContextEnvelope;
  }): OutboundCompositionPromptBundle {
    const { envelope, mode } = input;
    const clientVoice = this.readNullableString((envelope.campaignContext as Record<string, unknown>).clientVoice);
    const campaignGoal = this.readNullableString((envelope.campaignContext as Record<string, unknown>).campaignGoal);

    return {
      promptVersion: this.promptVersion,
      schemaName: this.schemaName,
      developerInstructions: [
        "You are composing cold outbound email copy.",
        "Return STRICT JSON only, with fields: subject, body, rationale, citationsUsed, personalizationFieldsUsed.",
        "Do not include markdown or wrapper text.",
        "Do not invent facts; use only provided evidence and context.",
        "Do not leak placeholders such as {{firstName}} or {{accountName}}.",
        "Keep tone professional, concise, and compliant.",
        "Ensure subject and body obey max length constraints supplied by context.",
        "Include a clear CTA in the body."
      ].join("\n"),
      userPayload: {
        request: {
          mode,
          objective: campaignGoal ?? "book a short intro conversation",
          clientVoice: clientVoice ?? "professional and concise",
          promptVersion: this.promptVersion,
          schemaVersion: envelope.systemContext.schemaVersion
        },
        campaign: {
          campaignId: envelope.campaignContext.campaignId,
          campaignName: envelope.campaignContext.campaignName,
          offerSummary: envelope.campaignContext.offerSummary,
          icpSummary: envelope.campaignContext.icpSummary,
          bannedClaimClasses: envelope.campaignContext.bannedClaimClasses,
          maxPersonalizationDepth: envelope.campaignContext.maxPersonalizationDepth
        },
        step: {
          stepNumber: envelope.systemContext.stepNumber,
          sequencePresetId: envelope.stepContext.sequencePresetId,
          resolutionSource: envelope.stepContext.resolutionSource,
          selectedTemplateId: envelope.stepContext.selectedTemplateId,
          selectedTemplateFramework: envelope.stepContext.selectedTemplateFramework
        },
        candidate: {
          contactId: envelope.candidateContext.contactId,
          accountId: envelope.candidateContext.accountId,
          canonicalContact: envelope.candidateContext.canonicalContact,
          canonicalAccount: envelope.candidateContext.canonicalAccount,
          verifiedFacts: envelope.candidateContext.verifiedFacts,
          inferredFacts: envelope.candidateContext.inferredFacts,
          missingFacts: envelope.candidateContext.missingFacts,
          evidenceRefs: envelope.candidateContext.evidenceRefs,
          personalizationRichness: envelope.candidateContext.personalizationRichness
        },
        priorInteraction: {
          priorMessagesAllowed: envelope.priorInteractionContext.priorMessagesAllowed,
          priorMessageSummary: envelope.priorInteractionContext.priorMessageSummary,
          threadState: envelope.priorInteractionContext.threadState
        },
        constraints: {
          maxSubjectLength: envelope.safetyContext.maxSubjectLength,
          maxBodyLength: envelope.safetyContext.maxBodyLength,
          requiredFields: envelope.safetyContext.requiredFields,
          bannedClaimClasses: envelope.safetyContext.bannedClaimClasses,
          reviewRequiredOnFailure: envelope.safetyContext.reviewRequiredOnFailure
        },
        outputContract: {
          requiredFields: ["subject", "body", "citationsUsed", "personalizationFieldsUsed"],
          optionalFields: ["rationale"],
          citationsRule: "Each citation should map to available evidence reference IDs when possible"
        }
      }
    };
  }

  private readNullableString(value: unknown): string | null {
    return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
  }
}

