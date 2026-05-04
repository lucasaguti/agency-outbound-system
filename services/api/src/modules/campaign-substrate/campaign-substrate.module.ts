import { Module } from "@nestjs/common";
import { CampaignSubstrateCatalogController } from "./controllers/campaign-substrate-catalog.controller";
import { CampaignSubstrateCampaignController } from "./controllers/campaign-substrate-campaign.controller";
import { CandidateSourceRunsController } from "./controllers/candidate-source-runs.controller";
import { DispatchJobsController } from "./controllers/dispatch-jobs.controller";
import { CampaignSubstrateCatalogService } from "./services/campaign-substrate-catalog.service";
import { CampaignSubstrateCampaignService } from "./services/campaign-substrate-campaign.service";
import { CampaignLaneInputService } from "./services/campaign-lane-input.service";
import { CampaignWorkspaceService } from "./services/campaign-workspace.service";
import { CampaignReadinessService } from "./services/campaign-readiness.service";
import { CampaignReadinessSnapshotService } from "./services/campaign-readiness-snapshot.service";
import { CampaignLaunchAuditService } from "./services/campaign-launch-audit.service";
import { CampaignLaunchService } from "./services/campaign-launch.service";
import { LaneBIdentificationService, SeamOnlyLaneBWebIdentificationProvider } from "./services/lane-b-identification.service";
import { CandidateDedupeService } from "./services/candidate-dedupe.service";
import { CandidatePoolPopulationService } from "./services/candidate-pool-population.service";
import { LaneANormalizationService, SeamOnlyLaneACsvProvider } from "./services/lane-a-normalization.service";
import { LaunchPopulationOrchestrationService } from "./services/launch-population-orchestration.service";
import { CampaignPipelineStatusService } from "./services/campaign-pipeline-status.service";
import { MessageCompositionService } from "./services/message-composition.service";
import { SendGridDispatchService } from "./services/sendgrid-dispatch.service";
import { SendGridModule } from "../../transitional-compatibility/v1-modules/integrations/sendgrid/sendgrid.module";
import { CampaignRuntimeSummaryService } from "./services/campaign-runtime-summary.service";
import { CampaignPauseService } from "./services/campaign-pause.service";
import { CampaignReplenishmentProfileService } from "./services/campaign-replenishment-profile.service";
import { WeeklyReplenishmentSchedulerService } from "./services/weekly-replenishment-scheduler.service";
import { WeeklyReplenishmentEvaluationService } from "./services/weekly-replenishment-evaluation.service";
import { WeeklyReplenishmentRunService } from "./services/weekly-replenishment-run.service";
import { WeeklyReplenishmentPipelineService } from "./services/weekly-replenishment-pipeline.service";
import { ReplenishmentApiService } from "./services/replenishment-api.service";

@Module({
  imports: [SendGridModule],
  controllers: [CampaignSubstrateCatalogController, CampaignSubstrateCampaignController, CandidateSourceRunsController, DispatchJobsController],
  providers: [
    CampaignSubstrateCatalogService,
    CampaignSubstrateCampaignService,
    CampaignLaneInputService,
    CampaignWorkspaceService,
    CampaignReadinessService,
    CampaignReadinessSnapshotService,
    CampaignLaunchAuditService,
    CampaignLaunchService,
    SeamOnlyLaneACsvProvider,
    LaneANormalizationService,
    SeamOnlyLaneBWebIdentificationProvider,
    LaneBIdentificationService,
    CandidateDedupeService,
    CandidatePoolPopulationService,
    LaunchPopulationOrchestrationService,
    CampaignPipelineStatusService,
    CampaignRuntimeSummaryService,
    CampaignPauseService,
    CampaignReplenishmentProfileService,
    WeeklyReplenishmentEvaluationService,
    WeeklyReplenishmentRunService,
    WeeklyReplenishmentPipelineService,
    ReplenishmentApiService,
    WeeklyReplenishmentSchedulerService,
    MessageCompositionService,
    SendGridDispatchService
  ]
})
export class CampaignSubstrateModule {}

