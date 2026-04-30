import { Injectable } from "@nestjs/common";

export interface RequiredFieldSupportResult {
  status: "SUPPORTED" | "REVIEW_REQUIRED" | "INSUFFICIENT";
  unsupportedFields: string[];
  inferredOnlyFields: string[];
  reason?: string;
}

@Injectable()
export class RequiredFieldSupportPolicy {
  evaluateContact(input: {
    accountId?: string | null;
    geography?: string | null;
    contactName?: string | null;
    buyerRoleClassification?: string | null;
    email?: string | null;
    accountLinkConfidence?: number | null;
    sourceProvenancePresent: boolean;
    llmSuggestedRole?: string | null;
  }): RequiredFieldSupportResult {
    const unsupportedFields: string[] = [];
    const inferredOnlyFields: string[] = [];

    if (!input.accountId) unsupportedFields.push("account_identity");
    if (!input.geography) unsupportedFields.push("geography");
    if (!input.contactName) unsupportedFields.push("contact_name");
    if (!input.email) unsupportedFields.push("email");
    if (!input.sourceProvenancePresent) unsupportedFields.push("provenance");
    if (!input.accountLinkConfidence || input.accountLinkConfidence < 0.7) unsupportedFields.push("account_linkage");

    const normalizedRole = input.buyerRoleClassification?.trim().toLowerCase();
    const deterministicRolePresent = Boolean(
      normalizedRole && normalizedRole !== "unknown" && normalizedRole !== "unclassified" && normalizedRole !== "unspecified"
    );
    if (!deterministicRolePresent && input.llmSuggestedRole) {
      inferredOnlyFields.push("buyer_role_classification");
    }
    if (!deterministicRolePresent && !input.llmSuggestedRole) {
      unsupportedFields.push("buyer_role_classification");
    }

    if (unsupportedFields.length > 0) {
      return {
        status: "INSUFFICIENT",
        unsupportedFields,
        inferredOnlyFields,
        reason: "missing_send_critical_non_llm_fields"
      };
    }

    if (inferredOnlyFields.length > 0) {
      return {
        status: "REVIEW_REQUIRED",
        unsupportedFields,
        inferredOnlyFields,
        reason: "send_critical_fields_depend_on_llm_inference"
      };
    }

    return {
      status: "SUPPORTED",
      unsupportedFields,
      inferredOnlyFields
    };
  }
}

