import { Injectable } from "@nestjs/common";
import { ContactEnrichmentAdapter, type ContactEnrichmentDiscoveryInput } from "./contact-enrichment.adapter";

@Injectable()
export class MockContactEnrichmentAdapter extends ContactEnrichmentAdapter {
  readonly sourceName = "mock_contact_enrichment";

  async discoverContacts(input: ContactEnrichmentDiscoveryInput) {
    const domain = this.normalizeDomain(input.account.websiteOrDomain) ?? `${this.slugify(input.account.accountName)}.example.com`;
    const seed = input.account.id.slice(-6).toLowerCase();

    const candidates = [
      {
        rawSourceId: `${input.account.id}:primary`,
        firstName: "Alex",
        lastName: "Harper",
        title: "Head of Partnerships",
        buyerRoleClassification: "decision_maker",
        email: `alex.${seed}@${domain}`,
        phone: "+1-555-0101",
        location: input.account.geography,
        sourceConfidence: 0.93,
        linkedinUrl: `https://linkedin.com/in/alex-${seed}`,
        timezone: "America/New_York",
        sourcePayload: {
          source: this.sourceName,
          accountId: input.account.id,
          variant: "high_confidence"
        }
      },
      {
        rawSourceId: `${input.account.id}:review`,
        firstName: "Jordan",
        lastName: "Lee",
        title: "Operations Manager",
        buyerRoleClassification: "influencer",
        email: `review.${seed}@${domain}`,
        location: input.account.geography,
        sourceConfidence: 0.61,
        sourcePayload: {
          source: this.sourceName,
          accountId: input.account.id,
          variant: "review_required"
        }
      },
      {
        rawSourceId: `${input.account.id}:invalid`,
        firstName: "Casey",
        lastName: "Ng",
        title: "Unknown",
        buyerRoleClassification: "unknown",
        email: `invalid.${seed}@${domain}`,
        location: input.account.geography,
        sourceConfidence: 0.42,
        sourcePayload: {
          source: this.sourceName,
          accountId: input.account.id,
          variant: "invalid"
        }
      }
    ];

    return {
      sourceName: this.sourceName,
      candidates: candidates.slice(0, Math.max(1, input.limitPerAccount)),
      warnings: []
    };
  }

  private normalizeDomain(value?: string | null): string | null {
    if (!value) {
      return null;
    }
    return value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/$/, "");
  }

  private slugify(value: string): string {
    return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "account";
  }
}

