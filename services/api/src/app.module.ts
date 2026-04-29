import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ConfigModule } from "@nestjs/config";
import { appEnvSchema } from "@repo/config";
import { AuthGuard } from "./common/guards/auth.guard";
import { PrismaModule } from "./infrastructure/prisma/prisma.module";
import { AccountsModule } from "./modules/accounts/accounts.module";
import { AuthModule } from "./modules/auth/auth.module";
import { CampaignCopyReviewsModule } from "./modules/campaign-copy-reviews/campaign-copy-reviews.module";
import { CampaignEconomicsModule } from "./modules/campaign-economics/campaign-economics.module";
import { CampaignEvaluationWindowsModule } from "./modules/campaign-evaluation-windows/campaign-evaluation-windows.module";
import { CandidateIdentificationRunsModule } from "./modules/candidate-identification-runs/candidate-identification-runs.module";
import { CampaignSandboxModule } from "./modules/campaign-sandbox/campaign-sandbox.module";
import { CampaignsModule } from "./modules/campaigns/campaigns.module";
import { BenchmarksModule } from "./modules/benchmarks/benchmarks.module";
import { ClientsModule } from "./modules/clients/clients.module";
import { ClientProfilesModule } from "./modules/client-profiles/client-profiles.module";
import { ContactsModule } from "./modules/contacts/contacts.module";
import { ContactDiscoveryModule } from "./modules/contact-discovery/contact-discovery.module";
import { DedupeModule } from "./modules/dedupe/dedupe.module";
import { EventLedgerModule } from "./modules/event-ledger/event-ledger.module";
import { HandoffsModule } from "./modules/handoffs/handoffs.module";
import { HealthModule } from "./modules/health/health.module";
import { LeadPoolModule } from "./modules/lead-pool/lead-pool.module";
import { LeadQualificationModule } from "./modules/lead-qualification/lead-qualification.module";
import { LlmControlPlaneModule } from "./modules/llm-control-plane/llm-control-plane.module";
import { IngestionModule } from "./modules/ingestion/ingestion.module";
import { IngestionLlmAssistModule } from "./modules/ingestion-llm-assist/ingestion-llm-assist.module";
import { MessagesModule } from "./modules/messages/messages.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { OutboundCompositionModule } from "./modules/outbound-composition/outbound-composition.module";
import { SendGridModule } from "./modules/integrations/sendgrid/sendgrid.module";
import { OffersModule } from "./modules/offers/offers.module";
import { PlaybooksModule } from "./modules/playbooks/playbooks.module";
import { RepliesModule } from "./modules/replies/replies.module";
import { ReplySlaModule } from "./modules/reply-sla/reply-sla.module";
import { ReportsModule } from "./modules/reports/reports.module";
import { SendingIdentitiesModule } from "./modules/sending-identities/sending-identities.module";
import { SequenceEnrollmentsModule } from "./modules/sequence-enrollments/sequence-enrollments.module";
import { SequencePresetsModule } from "./modules/sequence-presets/sequence-presets.module";
import { SuppressionsModule } from "./modules/suppressions/suppressions.module";
import { SystemOperationsModule } from "./modules/system-operations/system-operations.module";
import { TemplatesModule } from "./modules/templates/templates.module";
import { ThreadsModule } from "./modules/threads/threads.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (env) => appEnvSchema.parse(env)
    }),
    PrismaModule,
    EventLedgerModule,
    DedupeModule,
    AuthModule,
    NotificationsModule,
    HealthModule,
    PlaybooksModule,
    TemplatesModule,
    SequencePresetsModule,
    BenchmarksModule,
    OffersModule,
    ClientsModule,
    ClientProfilesModule,
    SendingIdentitiesModule,
    CampaignsModule,
    CampaignEvaluationWindowsModule,
    CampaignCopyReviewsModule,
    CampaignEconomicsModule,
    CandidateIdentificationRunsModule,
    CampaignSandboxModule,
    OutboundCompositionModule,
    LeadPoolModule,
    LlmControlPlaneModule,
    IngestionModule,
    IngestionLlmAssistModule,
    ContactDiscoveryModule,
    AccountsModule,
    ContactsModule,
    LeadQualificationModule,
    SequenceEnrollmentsModule,
    MessagesModule,
    SendGridModule,
    ThreadsModule,
    RepliesModule,
    ReplySlaModule,
    HandoffsModule,
    SuppressionsModule,
    ReportsModule,
    SystemOperationsModule
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AuthGuard
    }
  ]
})
export class AppModule {}
