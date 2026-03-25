import { Injectable } from "@nestjs/common";
import type { SecondaryValidationAdapter, SecondaryValidationInput, SecondaryValidationOutput } from "./secondary-validation.adapter";

@Injectable()
export class MockSecondaryValidationAdapter implements SecondaryValidationAdapter {
  readonly sourceName = "mock_secondary_validation";

  async validateAccount(input: SecondaryValidationInput): Promise<SecondaryValidationOutput> {
    const hasDomain = typeof input.candidate.websiteOrDomain === "string" && input.candidate.websiteOrDomain.length > 0;
    const confidenceDelta = hasDomain ? 0.07 : 0.03;
    return {
      sourceName: this.sourceName,
      recommendation: hasDomain ? "PASS" : "UNCERTAIN",
      confidenceDelta,
      findings: {
        hasDomain,
        inputCampaignId: input.campaignId,
        inputClientId: input.clientId
      }
    };
  }
}

