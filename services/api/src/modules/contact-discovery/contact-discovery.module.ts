import { Module } from "@nestjs/common";
import { DedupeModule } from "../dedupe/dedupe.module";
import { SuppressionsModule } from "../suppressions/suppressions.module";
import { ContactDiscoveryController } from "./contact-discovery.controller";
import { ContactDiscoveryService } from "./contact-discovery.service";
import { MockContactEnrichmentAdapter } from "./adapters/mock-contact-enrichment.adapter";
import { MockEmailVerificationAdapter } from "./adapters/mock-email-verification.adapter";
import { ContactAccountLinkagePolicy } from "./policies/contact-account-linkage.policy";
import { ContactReviewThresholdPolicy } from "./policies/contact-review-threshold.policy";
import { ContactSendabilityPolicy } from "./policies/contact-sendability.policy";

@Module({
  imports: [DedupeModule, SuppressionsModule],
  controllers: [ContactDiscoveryController],
  providers: [
    ContactDiscoveryService,
    MockContactEnrichmentAdapter,
    MockEmailVerificationAdapter,
    ContactAccountLinkagePolicy,
    ContactReviewThresholdPolicy,
    ContactSendabilityPolicy
  ],
  exports: [ContactDiscoveryService]
})
export class ContactDiscoveryModule {}

