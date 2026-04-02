import { Injectable } from "@nestjs/common";

type RichnessClass = "R0_MINIMAL" | "R1_LIGHT" | "R2_STANDARD" | "R3_PREMIUM";

@Injectable()
export class CompositionFactAssemblerService {
  assemble(input: {
    contact: {
      id: string;
      firstName: string;
      lastName: string | null;
      email: string;
      title: string | null;
      location: string;
      accountId: string;
    };
    account: {
      id: string;
      accountName: string;
      geography: string;
      websiteOrDomain: string | null;
      industrySegment: string | null;
    } | null;
    contactHypotheses: Array<{ title?: string | null; location?: string | null; confidence?: number | null }>;
    accountHypotheses: Array<{ industrySegment?: string | null; confidence?: number | null }>;
    evidenceRefs: Array<Record<string, unknown>>;
  }) {
    const verifiedFacts: Array<Record<string, unknown>> = [
      { key: "contact.firstName", value: input.contact.firstName, source: "canonical_contact" },
      { key: "contact.lastName", value: input.contact.lastName, source: "canonical_contact" },
      { key: "contact.email", value: input.contact.email, source: "canonical_contact" },
      { key: "contact.title", value: input.contact.title, source: "canonical_contact" },
      { key: "contact.location", value: input.contact.location, source: "canonical_contact" },
      { key: "account.accountName", value: input.account?.accountName ?? null, source: "canonical_account" },
      { key: "account.geography", value: input.account?.geography ?? null, source: "canonical_account" }
    ].filter((entry) => entry.value !== null && String(entry.value).trim().length > 0);

    const inferredFacts: Array<Record<string, unknown>> = [];

    for (const candidate of input.contactHypotheses) {
      if ((candidate.confidence ?? 0) >= 0.6 && candidate.title) {
        inferredFacts.push({
          key: "inferred.contactLikelyTitle",
          value: candidate.title,
          confidence: candidate.confidence,
          source: "contact_hypothesis"
        });
      }
      if ((candidate.confidence ?? 0) >= 0.6 && candidate.location) {
        inferredFacts.push({
          key: "inferred.contactLikelyLocation",
          value: candidate.location,
          confidence: candidate.confidence,
          source: "contact_hypothesis"
        });
      }
    }

    for (const candidate of input.accountHypotheses) {
      if ((candidate.confidence ?? 0) >= 0.6 && candidate.industrySegment) {
        inferredFacts.push({
          key: "inferred.accountLikelyIndustrySegment",
          value: candidate.industrySegment,
          confidence: candidate.confidence,
          source: "account_hypothesis"
        });
      }
    }

    const missingFacts = [
      "private_initiatives",
      "undisclosed_internal_metrics",
      "internal_tooling_stack",
      "undisclosed_revenue_or_headcount"
    ];

    const personalizationRichness = this.computeRichness({
      hasFirstName: !!input.contact.firstName,
      hasCompany: !!input.account?.accountName,
      hasRole: !!input.contact.title,
      hasGeography: !!(input.contact.location || input.account?.geography),
      strongSignals: inferredFacts.filter((fact) => Number(fact.confidence ?? 0) >= 0.75).length,
      evidenceSignals: input.evidenceRefs.length
    });

    return {
      verifiedFacts,
      inferredFacts,
      missingFacts,
      evidenceRefs: input.evidenceRefs,
      personalizationRichness
    };
  }

  private computeRichness(input: {
    hasFirstName: boolean;
    hasCompany: boolean;
    hasRole: boolean;
    hasGeography: boolean;
    strongSignals: number;
    evidenceSignals: number;
  }): RichnessClass {
    if (input.hasFirstName && input.hasCompany && input.hasRole && input.strongSignals >= 2 && input.evidenceSignals >= 2) {
      return "R3_PREMIUM";
    }

    if (input.hasFirstName && input.hasCompany && input.hasRole && (input.strongSignals >= 1 || input.evidenceSignals >= 1)) {
      return "R2_STANDARD";
    }

    if (input.hasFirstName && input.hasCompany && (input.hasGeography || input.strongSignals >= 1)) {
      return "R1_LIGHT";
    }

    return "R0_MINIMAL";
  }
}

