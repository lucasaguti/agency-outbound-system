import { Module } from "@nestjs/common";
import { CloudflareDnsProviderAdapter } from "./dns-providers/cloudflare-dns-provider.adapter";
import { ManualDnsProviderAdapter } from "./dns-providers/manual-dns-provider.adapter";
import { Route53DnsProviderAdapter } from "./dns-providers/route53-dns-provider.adapter";
import { SendingIdentityDnsService } from "./sending-identity-dns.service";
import { SendingIdentitiesController } from "./sending-identities.controller";
import { SendingIdentitiesService } from "./sending-identities.service";

@Module({
  controllers: [SendingIdentitiesController],
  providers: [
    SendingIdentitiesService,
    SendingIdentityDnsService,
    ManualDnsProviderAdapter,
    CloudflareDnsProviderAdapter,
    Route53DnsProviderAdapter
  ],
  exports: [SendingIdentitiesService, SendingIdentityDnsService]
})
export class SendingIdentitiesModule {}
