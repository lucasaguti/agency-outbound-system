import { Injectable } from "@nestjs/common";
import { ContactCandidateStatus, ContactVerificationStatus } from "@repo/db";

@Injectable()
export class ContactSendabilityPolicy {
  evaluate(input: {
    hasCanonicalAccount: boolean;
    hasBuyerRole: boolean;
    hasGeography: boolean;
    hasEmail: boolean;
    emailVerificationStatus: ContactVerificationStatus;
    accountLinkConfidence: number;
    minimumAccountLinkConfidence: number;
    hasSourceProvenance: boolean;
    hasSuppressionConflict: boolean;
    duplicateExists: boolean;
    campaignFitAccepted: boolean;
    reviewThresholdTriggered: boolean;
    reviewThresholdReason?: string;
  }) {
    if (input.duplicateExists) {
      return {
        status: ContactCandidateStatus.DUPLICATE,
        canImport: false,
        reason: "duplicate_contact_exists"
      };
    }

    const hardInvalidReasons: string[] = [];
    if (!input.hasCanonicalAccount) hardInvalidReasons.push("missing_canonical_account");
    if (!input.hasEmail) hardInvalidReasons.push("missing_email");
    if (input.emailVerificationStatus === ContactVerificationStatus.FAIL) hardInvalidReasons.push("email_verification_failed");

    if (hardInvalidReasons.length > 0) {
      return {
        status: ContactCandidateStatus.INVALID,
        canImport: false,
        reason: hardInvalidReasons.join(",")
      };
    }

    const rejectReasons: string[] = [];
    if (!input.hasBuyerRole) rejectReasons.push("missing_buyer_role");
    if (!input.hasGeography) rejectReasons.push("missing_geography");
    if (!input.hasSourceProvenance) rejectReasons.push("missing_source_provenance");
    if (!input.campaignFitAccepted) rejectReasons.push("campaign_fit_failed");
    if (input.hasSuppressionConflict) rejectReasons.push("suppression_conflict");

    if (rejectReasons.length > 0) {
      return {
        status: ContactCandidateStatus.REJECTED,
        canImport: false,
        reason: rejectReasons.join(",")
      };
    }

    if (
      input.reviewThresholdTriggered ||
      input.emailVerificationStatus === ContactVerificationStatus.UNCERTAIN ||
      input.accountLinkConfidence < input.minimumAccountLinkConfidence
    ) {
      return {
        status: ContactCandidateStatus.REVIEW_REQUIRED,
        canImport: false,
        reason:
          input.reviewThresholdReason ??
          (input.emailVerificationStatus === ContactVerificationStatus.UNCERTAIN
            ? "email_verification_uncertain"
            : "account_link_confidence_below_threshold")
      };
    }

    return {
      status: ContactCandidateStatus.VERIFIED,
      canImport: true,
      reason: undefined
    };
  }
}

