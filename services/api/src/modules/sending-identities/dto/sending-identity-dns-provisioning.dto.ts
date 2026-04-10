export type SendingIdentityDnsProvisioningSessionResponse = {
  id: string;
  sendingIdentityId: string;
  providerMode: string;
  idempotencyKey: string;
  status: string;
  startedAt: string;
  finishedAt: string | null;
  providerWorkflowId: string | null;
  reasonCodes: string[];
  metadata: unknown;
  evidence: unknown;
  createdAt: string;
  updatedAt: string;
};

export type ProvisionSendingIdentityDnsResponse = {
  identityId: string;
  providerMode: string;
  idempotencyKey: string;
  session: SendingIdentityDnsProvisioningSessionResponse;
  affectedRecordIds: string[];
  reasonCodes: string[];
  manualInstructions: Array<{
    recordId: string;
    recordType: string;
    host: string;
    expectedValue: string;
    guidance: string;
  }>;
};

