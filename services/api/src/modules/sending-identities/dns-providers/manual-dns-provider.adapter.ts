import { Injectable } from "@nestjs/common";
import { SendingIdentityDnsProviderMode } from "@repo/db";
import {
  type DnsManualInstruction,
  type DnsProviderProvisionInput,
  type DnsProvisioningOutcome,
  DnsProviderAdapter
} from "./dns-provider-adapter";

@Injectable()
export class ManualDnsProviderAdapter extends DnsProviderAdapter {
  getProviderType(): SendingIdentityDnsProviderMode {
    return SendingIdentityDnsProviderMode.MANUAL;
  }

  supportsAutoProvisioning(): boolean {
    return false;
  }

  buildManualInstructions(input: DnsProviderProvisionInput): DnsManualInstruction[] {
    return input.records.map((record) => ({
      recordId: record.id,
      recordType: record.recordType,
      host: record.host,
      expectedValue: record.expectedValue,
      guidance: `Create a ${record.recordType} record at ${record.host} with value: ${record.expectedValue}`
    }));
  }

  async provisionRecords(input: DnsProviderProvisionInput): Promise<DnsProvisioningOutcome> {
    const manualInstructions = this.buildManualInstructions(input);
    return {
      status: "manual_required",
      reasonCodes: ["DNS_MANUAL_PROVISIONING_REQUIRED"],
      evidence: {
        providerMode: "MANUAL",
        instructionCount: manualInstructions.length
      },
      records: input.records.map((record) => ({
        recordId: record.id,
        status: "manual_required",
        evidence: {
          providerMode: "MANUAL"
        }
      })),
      manualInstructions
    };
  }
}

