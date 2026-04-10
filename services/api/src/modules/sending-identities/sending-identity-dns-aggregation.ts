import {
  ReputationStatus,
  SendingIdentityDnsRecordPurpose,
  SendingIdentityDnsRecordStatus,
  SendingIdentityStatus,
  WarmupState
} from "@repo/db";

type DnsRecordInput = {
  id: string;
  recordType: string;
  purpose: SendingIdentityDnsRecordPurpose;
  host: string;
  expectedValue: string;
  providerRecordId: string | null;
  status: SendingIdentityDnsRecordStatus;
  lastCheckedAt: Date | null;
  ttlSeconds: number | null;
  evidence: unknown;
  createdAt: Date;
  updatedAt: Date;
};

type DnsCheckRunInput = {
  id: string;
  runKey: string | null;
  startedAt: Date;
  finishedAt: Date | null;
  status: string;
  reasonCodes: string[];
  resolverOutput: unknown;
  initiatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type IdentityLegacyInput = {
  status: SendingIdentityStatus;
  spfStatus: boolean;
  dkimStatus: boolean;
  dmarcStatus: boolean;
  warmupState: WarmupState;
  reputationStatus: ReputationStatus;
};

export type SendingIdentityDnsSummary = {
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
};

export function buildSendingIdentityDnsSummary(input: {
  records: DnsRecordInput[];
  checkRuns: DnsCheckRunInput[];
  identity: IdentityLegacyInput;
}): SendingIdentityDnsSummary {
  const { records, checkRuns, identity } = input;
  const byStatus: Record<string, number> = {};
  const byPurpose: Record<string, number> = {};

  for (const record of records) {
    byStatus[record.status] = (byStatus[record.status] ?? 0) + 1;
    byPurpose[record.purpose] = (byPurpose[record.purpose] ?? 0) + 1;
  }

  const purposeBuckets = {
    SPF: records.filter((record) => record.purpose === SendingIdentityDnsRecordPurpose.SPF),
    DKIM: records.filter((record) => record.purpose === SendingIdentityDnsRecordPurpose.DKIM),
    DMARC: records.filter((record) => record.purpose === SendingIdentityDnsRecordPurpose.DMARC)
  };

  const recordBackedConfigured = records.length > 0;
  const spfFallback = purposeBuckets.SPF.length === 0;
  const dkimFallback = purposeBuckets.DKIM.length === 0;
  const dmarcFallback = purposeBuckets.DMARC.length === 0;

  const purposeReady = (items: DnsRecordInput[], fallback: boolean, legacy: boolean): boolean => {
    if (fallback) {
      return legacy;
    }
    return items.some((record) => record.status === SendingIdentityDnsRecordStatus.VERIFIED);
  };

  const spfReady = purposeReady(purposeBuckets.SPF, spfFallback, identity.spfStatus);
  const dkimReady = purposeReady(purposeBuckets.DKIM, dkimFallback, identity.dkimStatus);
  const dmarcReady = purposeReady(purposeBuckets.DMARC, dmarcFallback, identity.dmarcStatus);
  const authReady = spfReady && dkimReady && dmarcReady;
  const warmupReady = identity.warmupState === WarmupState.WARMING || identity.warmupState === WarmupState.WARMED;
  const lifecycleReady =
    identity.status === SendingIdentityStatus.AUTHENTICATED ||
    identity.status === SendingIdentityStatus.WARMING ||
    identity.status === SendingIdentityStatus.ACTIVE;
  const activationGateMet = authReady && warmupReady && lifecycleReady && identity.reputationStatus !== ReputationStatus.CRITICAL;

  const failedCount = byStatus[SendingIdentityDnsRecordStatus.FAILED] ?? 0;
  const verifiedCount = byStatus[SendingIdentityDnsRecordStatus.VERIFIED] ?? 0;
  const dnsState: SendingIdentityDnsSummary["dnsState"] =
    records.length === 0
      ? "none"
      : failedCount > 0
        ? "failed"
        : verifiedCount === records.length
          ? "verified"
          : verifiedCount > 0
            ? "partial"
            : "unknown";

  const lastCheckedAt = records
    .map((record) => record.lastCheckedAt)
    .filter((value): value is Date => value instanceof Date)
    .sort((a, b) => b.getTime() - a.getTime())[0]
    ?.toISOString() ?? null;

  const reasonCodes = new Set<string>();
  const remediationHints = new Set<string>();

  if (!recordBackedConfigured) {
    reasonCodes.add("DNS_RECORDS_NOT_CONFIGURED");
    remediationHints.add("Create baseline SPF, DKIM, and DMARC DNS records to enable record-backed verification.");
  }
  if (!spfReady) {
    reasonCodes.add("DNS_SPF_NOT_READY");
    remediationHints.add("Publish and verify SPF TXT records for the sending domain.");
  }
  if (!dkimReady) {
    reasonCodes.add("DNS_DKIM_NOT_READY");
    remediationHints.add("Publish provider DKIM CNAME records and wait for verification.");
  }
  if (!dmarcReady) {
    reasonCodes.add("DNS_DMARC_NOT_READY");
    remediationHints.add("Add a DMARC TXT policy record and confirm DNS propagation.");
  }
  if (failedCount > 0) {
    reasonCodes.add("DNS_RECORD_FAILURE_PRESENT");
    remediationHints.add("Resolve failed DNS records before enabling activation workflows.");
  }
  if (!warmupReady) {
    reasonCodes.add("DNS_WARMUP_NOT_READY");
    remediationHints.add("Complete warmup progression before activation.");
  }
  if (identity.reputationStatus === ReputationStatus.CRITICAL) {
    reasonCodes.add("DNS_REPUTATION_CRITICAL");
    remediationHints.add("Reputation is critical; pause sends and remediate provider health signals first.");
  }

  for (const checkRun of checkRuns.slice(0, 3)) {
    for (const code of checkRun.reasonCodes) {
      reasonCodes.add(code);
    }
  }

  return {
    recordBackedConfigured,
    dnsState,
    groupedCounts: {
      byStatus,
      byPurpose
    },
    aggregate: {
      spfReady,
      dkimReady,
      dmarcReady,
      authReady,
      activationGateMet
    },
    legacyFallbackUsed: {
      spf: spfFallback,
      dkim: dkimFallback,
      dmarc: dmarcFallback
    },
    lastCheckedAt,
    reasonCodes: Array.from(reasonCodes),
    remediationHints: Array.from(remediationHints)
  };
}

