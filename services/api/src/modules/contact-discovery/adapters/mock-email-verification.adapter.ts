import { Injectable } from "@nestjs/common";
import { ContactVerificationStatus } from "@repo/db";
import { EmailVerificationAdapter, type EmailVerificationInput } from "./email-verification.adapter";

@Injectable()
export class MockEmailVerificationAdapter extends EmailVerificationAdapter {
  readonly sourceName = "mock_email_verification";

  async verifyEmail(input: EmailVerificationInput) {
    const normalized = input.email.trim().toLowerCase();
    if (normalized.includes("invalid")) {
      return {
        sourceName: this.sourceName,
        status: ContactVerificationStatus.FAIL,
        reason: "deterministic_invalid_marker",
        confidenceDelta: -0.35,
        evidence: {
          normalized,
          rule: "contains_invalid"
        }
      };
    }

    if (normalized.includes("review") || normalized.includes("uncertain")) {
      return {
        sourceName: this.sourceName,
        status: ContactVerificationStatus.UNCERTAIN,
        reason: "deterministic_uncertain_marker",
        confidenceDelta: -0.1,
        evidence: {
          normalized,
          rule: "contains_review_or_uncertain"
        }
      };
    }

    return {
      sourceName: this.sourceName,
      status: ContactVerificationStatus.PASS,
      confidenceDelta: 0.08,
      evidence: {
        normalized,
        accountDomain: input.accountDomain ?? null,
        rule: "default_pass"
      }
    };
  }
}

