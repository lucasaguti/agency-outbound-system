import { Injectable } from "@nestjs/common";
import type { AccountLlmAssistInput, ContactLlmAssistInput } from "./adapters/llm-assist.adapter";

@Injectable()
export class LlmAssistPromptBuilder {
  buildDeveloperInstructions(kind: "account" | "contact") {
    return [
      "You are an ingestion-assist model. Output is advisory only.",
      "Do not fabricate facts.",
      "If evidence is insufficient, mark uncertainty HIGH and explain why.",
      "Never claim send-critical fields are valid unless directly supported by provided evidence.",
      "Return only JSON matching the supplied schema.",
      `Assist kind: ${kind}`
    ].join(" ");
  }

  buildAccountPromptPayload(input: AccountLlmAssistInput) {
    return {
      candidateId: input.candidateId,
      facts: {
        accountName: input.accountName,
        websiteOrDomain: input.websiteOrDomain ?? null,
        geography: input.geography,
        accountType: input.accountType,
        industrySegment: input.industrySegment ?? null
      },
      provenance: input.sourceProvenance ?? {},
      requiredFieldHints: {
        sourceProvenancePresent: Boolean(input.sourceProvenance)
      }
    };
  }

  buildContactPromptPayload(input: ContactLlmAssistInput) {
    return {
      candidateId: input.candidateId,
      facts: {
        firstName: input.firstName,
        lastName: input.lastName ?? null,
        buyerRoleClassification: input.buyerRoleClassification ?? null,
        email: input.email ?? null,
        location: input.location ?? null
      },
      provenance: input.sourceProvenance ?? {},
      requiredFieldHints: {
        sourceProvenancePresent: Boolean(input.sourceProvenance)
      }
    };
  }
}

