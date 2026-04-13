export type ProviderAuthStatus = "UNCONFIGURED" | "PENDING" | "VERIFIED" | "FAILED" | "OVERRIDDEN";

export type ProviderExpectedDnsRecord = {
  host: string;
  recordType: string;
  expectedValue: string;
};

export type ProviderAuthSyncResult = {
  providerExternalId: string | null;
  providerAuthStatus: ProviderAuthStatus;
  reasonCodes: string[];
  checkedAt: Date;
  verifiedAt: Date | null;
  expectedDnsRecords: ProviderExpectedDnsRecord[];
  payloadEvidence: Record<string, unknown>;
};

export type ProviderAuthProvisionInput = {
  sendingIdentityId: string;
  domainName: string;
  fromEmail: string;
  providerExternalId: string | null;
  idempotencyKey: string;
};

export abstract class ProviderAuthAdapter {
  abstract getProviderType(): "NONE" | "SENDGRID";

  abstract provisionAuthenticatedDomain(input: ProviderAuthProvisionInput): Promise<ProviderAuthSyncResult>;

  abstract getAuthenticatedDomain(providerExternalId: string): Promise<ProviderAuthSyncResult>;

  abstract syncAuthenticatedDomain(input: ProviderAuthProvisionInput): Promise<ProviderAuthSyncResult>;

  abstract normalizeExpectedDnsRecords(payloadEvidence: Record<string, unknown>): ProviderExpectedDnsRecord[];
}

