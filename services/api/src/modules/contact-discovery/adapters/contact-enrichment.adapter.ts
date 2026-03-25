import type { Account } from "@repo/db";

export interface EnrichedContactCandidate {
  rawSourceId?: string;
  firstName: string;
  lastName?: string;
  title?: string;
  buyerRoleClassification?: string;
  email?: string;
  phone?: string;
  location?: string;
  sourceConfidence?: number;
  sourcePayload?: Record<string, unknown>;
  linkedinUrl?: string;
  timezone?: string;
}

export interface ContactEnrichmentDiscoveryInput {
  clientId: string;
  campaignId?: string;
  account: Pick<Account, "id" | "accountName" | "websiteOrDomain" | "geography" | "accountType" | "industrySegment">;
  limitPerAccount: number;
}

export interface ContactEnrichmentDiscoveryOutput {
  sourceName: string;
  candidates: EnrichedContactCandidate[];
  warnings?: string[];
}

export abstract class ContactEnrichmentAdapter {
  abstract readonly sourceName: string;

  abstract discoverContacts(input: ContactEnrichmentDiscoveryInput): Promise<ContactEnrichmentDiscoveryOutput>;
}

