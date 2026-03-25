import { Injectable } from "@nestjs/common";
import type { PrimaryAccountSourceCandidate } from "../adapters/primary-account-source.adapter";

@Injectable()
export class AccountIngestionGuardrailsPolicy {
  evaluate(input: {
    candidate: PrimaryAccountSourceCandidate;
    icpDefinition?: Record<string, unknown>;
    geographyScope?: Record<string, unknown>;
  }): {
    accepted: boolean;
    rejectionReason?: string;
    fitSummary: Record<string, unknown>;
  } {
    const allowedGeographies = this.readStringArray(
      input.geographyScope,
      ["geographies", "allowedGeographies", "include", "regions", "countries"]
    );
    const allowedAccountTypes = this.readStringArray(input.icpDefinition, ["accountTypes", "approvedAccountTypes"]);

    const geography = this.normalize(input.candidate.geography);
    const accountType = this.normalize(input.candidate.accountType);

    const geographyPass =
      allowedGeographies.length === 0 ||
      allowedGeographies.some((entry) => this.normalize(entry) === geography);

    if (!geographyPass) {
      return {
        accepted: false,
        rejectionReason: `geography_out_of_scope:${input.candidate.geography}`,
        fitSummary: {
          geographyPass,
          accountTypePass: true,
          allowedGeographies,
          allowedAccountTypes
        }
      };
    }

    const accountTypePass =
      allowedAccountTypes.length === 0 ||
      allowedAccountTypes.some((entry) => this.normalize(entry) === accountType);

    if (!accountTypePass) {
      return {
        accepted: false,
        rejectionReason: `account_type_out_of_scope:${input.candidate.accountType}`,
        fitSummary: {
          geographyPass,
          accountTypePass,
          allowedGeographies,
          allowedAccountTypes
        }
      };
    }

    return {
      accepted: true,
      fitSummary: {
        geographyPass,
        accountTypePass,
        allowedGeographies,
        allowedAccountTypes
      }
    };
  }

  private readStringArray(source: Record<string, unknown> | undefined, keys: string[]): string[] {
    if (!source || typeof source !== "object") {
      return [];
    }
    for (const key of keys) {
      const value = source[key];
      if (Array.isArray(value)) {
        return value
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map((item) => item.trim());
      }
    }
    return [];
  }

  private normalize(value: string): string {
    return value.trim().toLowerCase().replace(/\s+/g, " ");
  }
}

