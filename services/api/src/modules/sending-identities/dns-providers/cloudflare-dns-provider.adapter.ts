import { Injectable } from "@nestjs/common";
import { SendingIdentityDnsProviderMode } from "@repo/db";
import {
  type DnsManualInstruction,
  type DnsProviderProvisionInput,
  type DnsProvisioningOutcome,
  DnsProviderAdapter
} from "./dns-provider-adapter";

@Injectable()
export class CloudflareDnsProviderAdapter extends DnsProviderAdapter {
  getProviderType(): SendingIdentityDnsProviderMode {
    return SendingIdentityDnsProviderMode.CLOUDFLARE;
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
      guidance: `Cloudflare placeholder mode: create ${record.recordType} ${record.host} -> ${record.expectedValue}`
    }));
  }

  async provisionRecords(input: DnsProviderProvisionInput): Promise<DnsProvisioningOutcome> {
    const manualInstructions = this.buildManualInstructions(input);
    return {
      status: "manual_required",
      reasonCodes: ["DNS_PROVIDER_NOT_AUTOMATED", "DNS_PROVIDER_CLOUDFLARE_PLACEHOLDER"],
      evidence: {
        providerMode: "CLOUDFLARE",
        supportsAutoProvisioning: false
      },
      records: input.records.map((record) => ({
        recordId: record.id,
        status: "manual_required",
        evidence: { providerMode: "CLOUDFLARE" }
      })),
      manualInstructions
    };
  }
}

