import { Injectable } from "@nestjs/common";

type CampaignCompositionPolicy = "NONE" | "TEMPLATE_ONLY" | "LLM_BOUNDED" | "LLM_PREMIUM";
type OutboundCompositionMode =
  | "DETERMINISTIC_TEMPLATE"
  | "LLM_BOUNDED_PERSONALIZATION"
  | "LLM_HIGH_PERSONALIZATION";
type PersonalizationMode = "MINIMAL" | "LIGHT" | "DEEP";
type PersonalizationRichnessClass = "R0_MINIMAL" | "R1_LIGHT" | "R2_STANDARD" | "R3_PREMIUM";

@Injectable()
export class CompositionPolicyService {
  selectMode(input: {
    compositionPolicy: CampaignCompositionPolicy;
    personalizationMode: PersonalizationMode;
  }): OutboundCompositionMode {
    if (input.compositionPolicy === "LLM_PREMIUM") {
      return input.personalizationMode === "DEEP"
        ? "LLM_HIGH_PERSONALIZATION"
        : "LLM_BOUNDED_PERSONALIZATION";
    }

    if (input.compositionPolicy === "LLM_BOUNDED") {
      return "LLM_BOUNDED_PERSONALIZATION";
    }

    return "DETERMINISTIC_TEMPLATE";
  }

  computeRichness(input: {
    firstName: string;
    title: string | null;
    personalizationNotes: string | null;
  }): PersonalizationRichnessClass {
    const signals = [input.firstName, input.title ?? "", input.personalizationNotes ?? ""].filter(
      (value) => value.trim().length > 0
    ).length;

    if (signals >= 3) {
      return "R3_PREMIUM";
    }
    if (signals === 2) {
      return "R2_STANDARD";
    }
    if (signals === 1) {
      return "R1_LIGHT";
    }
    return "R0_MINIMAL";
  }
}

