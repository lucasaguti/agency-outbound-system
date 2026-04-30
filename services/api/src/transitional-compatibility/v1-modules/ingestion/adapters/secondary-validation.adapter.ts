import type { PrimaryAccountSourceCandidate } from "./primary-account-source.adapter";

export interface SecondaryValidationInput {
  candidate: PrimaryAccountSourceCandidate;
  clientId: string;
  campaignId: string;
}

export interface SecondaryValidationOutput {
  sourceName: string;
  recommendation: "PASS" | "FAIL" | "UNCERTAIN";
  confidenceDelta?: number;
  findings?: Record<string, unknown>;
}

export interface SecondaryValidationAdapter {
  readonly sourceName: string;
  validateAccount(input: SecondaryValidationInput): Promise<SecondaryValidationOutput>;
}

