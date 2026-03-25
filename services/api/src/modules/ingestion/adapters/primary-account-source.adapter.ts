export interface PrimaryAccountSourceCandidate {
  rawSourceId?: string;
  accountName: string;
  websiteOrDomain?: string;
  geography: string;
  accountType: string;
  industrySegment?: string;
  sourceConfidence?: number;
  sourcePayload?: Record<string, unknown>;
}

export interface PrimaryAccountSourceInput {
  clientId: string;
  campaignId: string;
  limit: number;
  icpDefinition?: Record<string, unknown>;
  geographyScope?: Record<string, unknown>;
}

export interface PrimaryAccountSourceOutput {
  sourceName: string;
  candidates: PrimaryAccountSourceCandidate[];
  warnings?: string[];
}

export interface PrimaryAccountSourceAdapter {
  readonly sourceName: string;
  discoverAccounts(input: PrimaryAccountSourceInput): Promise<PrimaryAccountSourceOutput>;
}

