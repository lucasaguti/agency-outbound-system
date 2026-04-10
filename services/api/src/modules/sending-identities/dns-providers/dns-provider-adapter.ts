import type { SendingIdentityDnsProviderMode, SendingIdentityDnsRecordPurpose, SendingIdentityDnsRecordType } from "@repo/db";

export type DnsProvisioningRecordInput = {
  id: string;
  purpose: SendingIdentityDnsRecordPurpose;
  recordType: SendingIdentityDnsRecordType;
  host: string;
  expectedValue: string;
};

export type DnsManualInstruction = {
  recordId: string;
  recordType: string;
  host: string;
  expectedValue: string;
  guidance: string;
};

export type DnsProvisioningOutcome = {
  status: "completed" | "partial" | "failed" | "manual_required";
  providerWorkflowId?: string;
  reasonCodes?: string[];
  evidence?: Record<string, unknown>;
  records: Array<{
    recordId: string;
    status: "provisioned" | "manual_required" | "failed";
    providerRecordId?: string;
    evidence?: Record<string, unknown>;
  }>;
  manualInstructions?: DnsManualInstruction[];
};

export type DnsProviderProvisionInput = {
  sendingIdentityId: string;
  domainName: string;
  providerLabel: string;
  idempotencyKey: string;
  records: DnsProvisioningRecordInput[];
};

export abstract class DnsProviderAdapter {
  abstract getProviderType(): SendingIdentityDnsProviderMode;

  abstract supportsAutoProvisioning(): boolean;

  abstract provisionRecords(input: DnsProviderProvisionInput): Promise<DnsProvisioningOutcome>;

  abstract buildManualInstructions(input: DnsProviderProvisionInput): DnsManualInstruction[];
}

