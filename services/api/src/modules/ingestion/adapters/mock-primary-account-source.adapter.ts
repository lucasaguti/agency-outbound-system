import { Injectable } from "@nestjs/common";
import type {
  PrimaryAccountSourceAdapter,
  PrimaryAccountSourceInput,
  PrimaryAccountSourceOutput
} from "./primary-account-source.adapter";

@Injectable()
export class MockPrimaryAccountSourceAdapter implements PrimaryAccountSourceAdapter {
  readonly sourceName = "mock_primary_account_source";

  async discoverAccounts(input: PrimaryAccountSourceInput): Promise<PrimaryAccountSourceOutput> {
    const suffix = input.campaignId.slice(-6);
    const candidates = [
      {
        rawSourceId: `src-${suffix}-001`,
        accountName: "Duplicate Seed Account",
        websiteOrDomain: "duplicate.example.com",
        geography: "US",
        accountType: "B2B",
        industrySegment: "SaaS",
        sourceConfidence: 0.91,
        sourcePayload: { tier: "A", mock: true }
      },
      {
        rawSourceId: `src-${suffix}-002`,
        accountName: "New Importable Labs",
        websiteOrDomain: "new-importable-labs.example",
        geography: "US",
        accountType: "B2B",
        industrySegment: "Software",
        sourceConfidence: 0.84,
        sourcePayload: { tier: "B", mock: true }
      },
      {
        rawSourceId: `src-${suffix}-003`,
        accountName: "Out Of Scope Geo Ventures",
        websiteOrDomain: "oos-geo-ventures.example",
        geography: "Antarctica",
        accountType: "B2B",
        industrySegment: "Research",
        sourceConfidence: 0.73,
        sourcePayload: { tier: "C", mock: true }
      },
      {
        rawSourceId: `src-${suffix}-004`,
        accountName: "Name Geo Canonical Fallback",
        geography: "US",
        accountType: "B2B",
        industrySegment: "Consulting",
        sourceConfidence: 0.67,
        sourcePayload: { tier: "C", mock: true }
      }
    ];

    return {
      sourceName: this.sourceName,
      candidates: candidates.slice(0, Math.max(1, Math.min(input.limit, candidates.length))),
      warnings: []
    };
  }
}

