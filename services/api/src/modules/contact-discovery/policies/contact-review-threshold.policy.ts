import { Injectable } from "@nestjs/common";
import { ContactVerificationStatus } from "@repo/db";

@Injectable()
export class ContactReviewThresholdPolicy {
  evaluate(input: {
    emailVerificationStatus: ContactVerificationStatus;
    accountLinkConfidence: number;
    sourceConfidence: number;
    minimumLinkConfidence: number;
  }) {
    if (input.emailVerificationStatus === ContactVerificationStatus.UNCERTAIN) {
      return {
        reviewRequired: true,
        reason: "email_verification_uncertain"
      };
    }

    if (input.accountLinkConfidence < input.minimumLinkConfidence) {
      return {
        reviewRequired: true,
        reason: "account_link_confidence_below_threshold"
      };
    }

    if (input.sourceConfidence < 0.6) {
      return {
        reviewRequired: true,
        reason: "source_confidence_below_threshold"
      };
    }

    return {
      reviewRequired: false,
      reason: undefined
    };
  }
}

