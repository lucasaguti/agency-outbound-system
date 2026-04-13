export type SendingIdentityDnsRecordRow = {
  id: string;
  sendingIdentityId: string;
  recordType: string;
  purpose: string;
  host: string;
  expectedValue: string;
  providerRecordId: string | null;
  status: string;
  lastCheckedAt: string | null;
  ttlSeconds: number | null;
  evidence: unknown;
  createdAt: string;
  updatedAt: string;
};

export type SendingIdentityDnsCheckRunRow = {
  id: string;
  sendingIdentityId: string;
  runKey: string | null;
  startedAt: string;
  finishedAt: string | null;
  status: string;
  reasonCodes: string[];
  resolverOutput: unknown;
  initiatedBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SendingIdentityDnsSummaryResponse = {
  recordBackedConfigured: boolean;
  dnsState: "none" | "partial" | "verified" | "failed" | "unknown";
  groupedCounts: {
    byStatus: Record<string, number>;
    byPurpose: Record<string, number>;
  };
  aggregate: {
    spfReady: boolean;
    dkimReady: boolean;
    dmarcReady: boolean;
    authReady: boolean;
    activationGateMet: boolean;
  };
  legacyFallbackUsed: {
    spf: boolean;
    dkim: boolean;
    dmarc: boolean;
  };
  lastCheckedAt: string | null;
  reasonCodes: string[];
  remediationHints: string[];
  provider: {
    providerType: "NONE" | "SENDGRID";
    providerAuthStatus: "UNCONFIGURED" | "PENDING" | "VERIFIED" | "FAILED" | "OVERRIDDEN";
    providerReady: boolean;
    providerExternalId: string | null;
    providerLastCheckedAt: string | null;
    providerVerifiedAt: string | null;
    providerReasonCodes: string[];
    providerEvidenceAvailable: boolean;
  };
};

export type SendingIdentityDnsRecordsResponse = {
  identityId: string;
  records: SendingIdentityDnsRecordRow[];
  summary: SendingIdentityDnsSummaryResponse;
};

export type SendingIdentityDnsCheckRunsResponse = {
  identityId: string;
  runs: SendingIdentityDnsCheckRunRow[];
  summary: SendingIdentityDnsSummaryResponse;
};

