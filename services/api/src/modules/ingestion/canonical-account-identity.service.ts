import { Injectable } from "@nestjs/common";
import { prisma } from "@repo/db";

export type AccountIdentityResolution = {
  canonicalAccountId?: string;
  canonicalMatchCandidateId?: string;
  accountMergeStatus: "NOT_EVALUATED" | "MATCHED" | "AMBIGUOUS" | "CONFLICT" | "MANUAL_REVIEW_REQUIRED";
  accountConflictFlags: string[];
  matchConfidence?: number;
};

@Injectable()
export class CanonicalAccountIdentityService {
  async resolve(input: {
    clientId: string;
    accountName: string;
    websiteOrDomain?: string;
    geography?: string;
  }): Promise<AccountIdentityResolution> {
    const normalizedDomain = this.normalizeDomain(input.websiteOrDomain);
    const normalizedName = this.normalizeText(input.accountName);
    const normalizedGeo = this.normalizeText(input.geography);

    const accounts = await prisma.account.findMany({
      where: { clientId: input.clientId },
      select: {
        id: true,
        accountName: true,
        websiteOrDomain: true,
        geography: true
      }
    });

    const domainMatches = normalizedDomain
      ? accounts.filter((row) => this.normalizeDomain(row.websiteOrDomain) === normalizedDomain)
      : [];

    if (domainMatches.length === 1) {
      return {
        canonicalAccountId: domainMatches[0]!.id,
        canonicalMatchCandidateId: domainMatches[0]!.id,
        accountMergeStatus: "MATCHED",
        accountConflictFlags: [],
        matchConfidence: 1
      };
    }

    if (domainMatches.length > 1) {
      return {
        accountMergeStatus: "AMBIGUOUS",
        accountConflictFlags: ["ambiguous_account_domain_match"],
        matchConfidence: 0.6
      };
    }

    const nameGeoMatches = accounts.filter((row) => {
      return this.normalizeText(row.accountName) === normalizedName && this.normalizeText(row.geography) === normalizedGeo;
    });

    if (nameGeoMatches.length === 1) {
      return {
        canonicalAccountId: nameGeoMatches[0]!.id,
        canonicalMatchCandidateId: nameGeoMatches[0]!.id,
        accountMergeStatus: "MATCHED",
        accountConflictFlags: [],
        matchConfidence: 0.85
      };
    }

    if (nameGeoMatches.length > 1) {
      return {
        accountMergeStatus: "AMBIGUOUS",
        accountConflictFlags: ["ambiguous_account_name_geo_match"],
        matchConfidence: 0.55
      };
    }

    return {
      accountMergeStatus: "NOT_EVALUATED",
      accountConflictFlags: []
    };
  }

  private normalizeText(value: string | null | undefined): string {
    if (!value) {
      return "";
    }
    return value.trim().toLowerCase().replace(/\s+/g, " ");
  }

  private normalizeDomain(value: string | null | undefined): string {
    if (!value) {
      return "";
    }
    return value
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/\/$/, "")
      .split("/")[0]!
      .split("?")[0]!;
  }
}

