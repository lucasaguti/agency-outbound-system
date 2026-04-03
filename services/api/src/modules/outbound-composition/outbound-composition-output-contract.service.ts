import { Injectable } from "@nestjs/common";
import { OutboundCompositionLlmError } from "./composition-provider";

export interface OutboundCompositionContractShape {
  subject: string;
  body: string;
  rationale?: string;
  citationsUsed: string[];
  personalizationFieldsUsed: string[];
}

@Injectable()
export class OutboundCompositionOutputContractService {
  validate(value: {
    subject: unknown;
    body: unknown;
    rationale?: unknown;
    citationsUsed?: unknown;
    personalizationFieldsUsed?: unknown;
  }): OutboundCompositionContractShape {
    const subject = this.readRequiredString(value.subject, "subject");
    const body = this.readRequiredString(value.body, "body");
    const rationale = this.readOptionalString(value.rationale);
    const citationsUsed = this.readStringArray(value.citationsUsed);
    const personalizationFieldsUsed = this.readStringArray(value.personalizationFieldsUsed);

    if (subject.length > 240) {
      throw new OutboundCompositionLlmError(
        "llm_output_validation_failed",
        "output_validation_failed",
        false,
        "subject_too_long"
      );
    }

    if (body.length > 8000) {
      throw new OutboundCompositionLlmError(
        "llm_output_validation_failed",
        "output_validation_failed",
        false,
        "body_too_long"
      );
    }

    return {
      subject,
      body,
      rationale,
      citationsUsed,
      personalizationFieldsUsed
    };
  }

  private readRequiredString(value: unknown, field: string): string {
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
    throw new OutboundCompositionLlmError(
      "llm_output_validation_failed",
      "output_validation_failed",
      false,
      `missing_required_field:${field}`
    );
  }

  private readOptionalString(value: unknown): string | undefined {
    return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
  }

  private readStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) {
      return [];
    }
    return value
      .filter((entry): entry is string => typeof entry === "string")
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);
  }
}

