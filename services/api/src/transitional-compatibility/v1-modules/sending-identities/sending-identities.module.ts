import { Module } from "@nestjs/common";
import { CloudflareDnsProviderAdapter } from "./dns-providers/cloudflare-dns-provider.adapter";
import { ManualDnsProviderAdapter } from "./dns-providers/manual-dns-provider.adapter";
import { Route53DnsProviderAdapter } from "./dns-providers/route53-dns-provider.adapter";
import { SendGridAuthenticatedDomainAdapter } from "./provider-auth-providers/sendgrid-authenticated-domain.adapter";
import { SendingIdentityDnsVerificationScheduler } from "./sending-identity-dns-verification.scheduler";
import { SendingIdentityDnsVerificationService } from "./sending-identity-dns-verification.service";
import { SendingIdentityDnsService } from "./sending-identity-dns.service";
import { SendingIdentitiesController } from "./sending-identities.controller";
import { SendingIdentitiesService } from "./sending-identities.service";

@Module({
  controllers: [SendingIdentitiesController],
  providers: [
    SendingIdentitiesService,
    SendingIdentityDnsService,
    SendingIdentityDnsVerificationService,
    SendingIdentityDnsVerificationScheduler,
    ManualDnsProviderAdapter,
    CloudflareDnsProviderAdapter,
    Route53DnsProviderAdapter,
    SendGridAuthenticatedDomainAdapter
  ],
  exports: [
    SendingIdentitiesService,
    SendingIdentityDnsService,
    SendingIdentityDnsVerificationService,
    SendingIdentityDnsVerificationScheduler
  ]
})
export class SendingIdentitiesModule {}
