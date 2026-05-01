-- CreateEnum
CREATE TYPE "CampaignLaneMode" AS ENUM ('A', 'B', 'DUAL');

-- CreateEnum
CREATE TYPE "GeographyMode" AS ENUM ('NO_PREFERENCE', 'TARGETED');

-- CreateEnum
CREATE TYPE "TemplateChannel" AS ENUM ('EMAIL');

-- CreateEnum
CREATE TYPE "SubstrateCompletenessStatus" AS ENUM ('COMPLETE', 'INCOMPLETE');

-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "dispatchScheduleId" TEXT,
ADD COLUMN     "geographicCoverageId" TEXT,
ADD COLUMN     "laneMode" "CampaignLaneMode",
ADD COLUMN     "sequenceId" TEXT;

-- AlterTable
ALTER TABLE "Template" ADD COLUMN     "channel" "TemplateChannel" NOT NULL DEFAULT 'EMAIL';

-- CreateTable
CREATE TABLE "GeographicCoverage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mode" "GeographyMode" NOT NULL DEFAULT 'NO_PREFERENCE',
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GeographicCoverage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GeographicCoverageRule" (
    "id" TEXT NOT NULL,
    "geographicCoverageId" TEXT NOT NULL,
    "countryCode" TEXT,
    "region" TEXT,
    "city" TEXT,
    "postalPrefix" TEXT,
    "orderIndex" INTEGER NOT NULL,

    CONSTRAINT "GeographicCoverageRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SequencePresetStep" (
    "id" TEXT NOT NULL,
    "sequencePresetId" TEXT NOT NULL,
    "stepNumber" INTEGER NOT NULL,
    "name" TEXT,
    "waitDaysAfterPrevious" INTEGER NOT NULL DEFAULT 0,
    "templateRecommendationNotes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SequencePresetStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sequence" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "sourceSequencePresetId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Sequence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SequenceStep" (
    "id" TEXT NOT NULL,
    "sequenceId" TEXT NOT NULL,
    "stepNumber" INTEGER NOT NULL,
    "name" TEXT,
    "templateId" TEXT,
    "waitDaysAfterPrevious" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SequenceStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignDispatchSchedule" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "timezone" TEXT NOT NULL,
    "dispatchDaysJson" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "dailyDispatchTarget" INTEGER NOT NULL,
    "sendWindowStart" TEXT,
    "sendWindowEnd" TEXT,
    "activeDispatchDaysCount" INTEGER NOT NULL,
    "weeklyRequiredCandidates" INTEGER NOT NULL,
    "targetPoolSize" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignDispatchSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignTemplateAssignment" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "sequenceStepId" TEXT,
    "orderIndex" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignTemplateAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignSubstrateSnapshot" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "playbookPresent" BOOLEAN NOT NULL DEFAULT false,
    "offerPresent" BOOLEAN NOT NULL DEFAULT false,
    "sequencePresetPresent" BOOLEAN NOT NULL DEFAULT false,
    "sequenceResolved" BOOLEAN NOT NULL DEFAULT false,
    "templatesPresent" BOOLEAN NOT NULL DEFAULT false,
    "geographicCoveragePresent" BOOLEAN NOT NULL DEFAULT false,
    "sendingIdentityPresent" BOOLEAN NOT NULL DEFAULT false,
    "dispatchSchedulePresent" BOOLEAN NOT NULL DEFAULT false,
    "laneModePresent" BOOLEAN NOT NULL DEFAULT false,
    "completenessStatus" "SubstrateCompletenessStatus" NOT NULL DEFAULT 'INCOMPLETE',
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "detailsJson" JSONB,

    CONSTRAINT "CampaignSubstrateSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GeographicCoverage_mode_isActive_idx" ON "GeographicCoverage"("mode", "isActive");

-- CreateIndex
CREATE INDEX "GeographicCoverageRule_geographicCoverageId_orderIndex_idx" ON "GeographicCoverageRule"("geographicCoverageId", "orderIndex");

-- CreateIndex
CREATE INDEX "SequencePresetStep_sequencePresetId_isActive_idx" ON "SequencePresetStep"("sequencePresetId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "SequencePresetStep_sequencePresetId_stepNumber_key" ON "SequencePresetStep"("sequencePresetId", "stepNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Sequence_campaignId_key" ON "Sequence"("campaignId");

-- CreateIndex
CREATE INDEX "Sequence_sourceSequencePresetId_idx" ON "Sequence"("sourceSequencePresetId");

-- CreateIndex
CREATE INDEX "SequenceStep_sequenceId_isActive_idx" ON "SequenceStep"("sequenceId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "SequenceStep_sequenceId_stepNumber_key" ON "SequenceStep"("sequenceId", "stepNumber");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignDispatchSchedule_campaignId_key" ON "CampaignDispatchSchedule"("campaignId");

-- CreateIndex
CREATE INDEX "CampaignTemplateAssignment_campaignId_orderIndex_idx" ON "CampaignTemplateAssignment"("campaignId", "orderIndex");

-- CreateIndex
CREATE INDEX "CampaignTemplateAssignment_templateId_idx" ON "CampaignTemplateAssignment"("templateId");

-- CreateIndex
CREATE INDEX "CampaignTemplateAssignment_sequenceStepId_idx" ON "CampaignTemplateAssignment"("sequenceStepId");

-- CreateIndex
CREATE INDEX "CampaignSubstrateSnapshot_campaignId_computedAt_idx" ON "CampaignSubstrateSnapshot"("campaignId", "computedAt");

-- CreateIndex
CREATE INDEX "Campaign_laneMode_status_idx" ON "Campaign"("laneMode", "status");

-- CreateIndex
CREATE INDEX "Campaign_geographicCoverageId_idx" ON "Campaign"("geographicCoverageId");

-- AddForeignKey
ALTER TABLE "GeographicCoverageRule" ADD CONSTRAINT "GeographicCoverageRule_geographicCoverageId_fkey" FOREIGN KEY ("geographicCoverageId") REFERENCES "GeographicCoverage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SequencePresetStep" ADD CONSTRAINT "SequencePresetStep_sequencePresetId_fkey" FOREIGN KEY ("sequencePresetId") REFERENCES "SequencePreset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_geographicCoverageId_fkey" FOREIGN KEY ("geographicCoverageId") REFERENCES "GeographicCoverage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sequence" ADD CONSTRAINT "Sequence_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SequenceStep" ADD CONSTRAINT "SequenceStep_sequenceId_fkey" FOREIGN KEY ("sequenceId") REFERENCES "Sequence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SequenceStep" ADD CONSTRAINT "SequenceStep_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "Template"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignDispatchSchedule" ADD CONSTRAINT "CampaignDispatchSchedule_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignTemplateAssignment" ADD CONSTRAINT "CampaignTemplateAssignment_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignTemplateAssignment" ADD CONSTRAINT "CampaignTemplateAssignment_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "Template"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignTemplateAssignment" ADD CONSTRAINT "CampaignTemplateAssignment_sequenceStepId_fkey" FOREIGN KEY ("sequenceStepId") REFERENCES "SequenceStep"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignSubstrateSnapshot" ADD CONSTRAINT "CampaignSubstrateSnapshot_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
