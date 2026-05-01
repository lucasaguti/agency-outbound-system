-- CreateEnum
CREATE TYPE "LaunchReadinessGroupKey" AS ENUM ('ACCESS_AUTH_READY', 'CAMPAIGN_SUBSTRATE_READY', 'LANE_INPUT_READY', 'SENDING_IDENTITY_READY', 'LAUNCH_AUTHORITY_READY');

-- CreateEnum
CREATE TYPE "LaunchReadinessStatus" AS ENUM ('READY', 'BLOCKED', 'NEEDS_REVIEW');

-- CreateEnum
CREATE TYPE "CampaignLaunchRecordStatus" AS ENUM ('REQUESTED', 'ACCEPTED', 'REJECTED', 'CANCELED');

-- AlterTable
ALTER TABLE "Campaign"
ADD COLUMN "lastReadinessSnapshotId" TEXT,
ADD COLUMN "latestLaunchRecordId" TEXT,
ADD COLUMN "launchedAt" TIMESTAMP(3),
ADD COLUMN "activatedAt" TIMESTAMP(3),
ADD COLUMN "pausedAt" TIMESTAMP(3),
ADD COLUMN "completedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "CampaignCsvUpload" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "originalFilename" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "uploadedByUserId" TEXT NOT NULL,
    "rowCount" INTEGER,
    "parseStatus" TEXT,
    "parseNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignCsvUpload_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignCandidateDiscoveryConfig" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "industryKeywords" TEXT,
    "roleKeywords" TEXT,
    "companySizeMin" INTEGER,
    "companySizeMax" INTEGER,
    "websiteSignals" TEXT,
    "geographyModeSnapshot" TEXT NOT NULL,
    "discoveryNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignCandidateDiscoveryConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProviderCapabilityState" (
    "id" TEXT NOT NULL,
    "providerKey" "ProviderKey" NOT NULL,
    "isConfigured" BOOLEAN NOT NULL DEFAULT false,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "webSearchEnabled" BOOLEAN,
    "checkedAt" TIMESTAMP(3),
    "notes" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProviderCapabilityState_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignReadinessSnapshot" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accessAuthReadyStatus" "LaunchReadinessStatus" NOT NULL,
    "campaignSubstrateReadyStatus" "LaunchReadinessStatus" NOT NULL,
    "laneInputReadyStatus" "LaunchReadinessStatus" NOT NULL,
    "sendingIdentityReadyStatus" "LaunchReadinessStatus" NOT NULL,
    "launchAuthorityReadyStatus" "LaunchReadinessStatus" NOT NULL,
    "overallReady" BOOLEAN NOT NULL DEFAULT false,
    "summaryJson" JSONB,
    "detailsJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignReadinessSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignReadinessCheck" (
    "id" TEXT NOT NULL,
    "readinessSnapshotId" TEXT NOT NULL,
    "groupKey" "LaunchReadinessGroupKey" NOT NULL,
    "checkKey" TEXT NOT NULL,
    "status" "LaunchReadinessStatus" NOT NULL,
    "message" TEXT NOT NULL,
    "detailsJson" JSONB,
    "orderIndex" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignReadinessCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignLaunchRecord" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "launchedByUserId" TEXT NOT NULL,
    "readinessSnapshotId" TEXT NOT NULL,
    "laneModeSnapshot" "CampaignLaneMode" NOT NULL,
    "playbookIdSnapshot" TEXT NOT NULL,
    "offerIdSnapshot" TEXT NOT NULL,
    "sequencePresetIdSnapshot" TEXT NOT NULL,
    "sequenceIdSnapshot" TEXT,
    "geographicCoverageIdSnapshot" TEXT NOT NULL,
    "sendingIdentityIdSnapshot" TEXT NOT NULL,
    "dispatchScheduleIdSnapshot" TEXT NOT NULL,
    "status" "CampaignLaunchRecordStatus" NOT NULL DEFAULT 'REQUESTED',
    "requestAcceptedAt" TIMESTAMP(3),
    "requestRejectedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignLaunchRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LaunchRecordEvent" (
    "id" TEXT NOT NULL,
    "campaignLaunchRecordId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "detailsJson" JSONB,

    CONSTRAINT "LaunchRecordEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Campaign_lastReadinessSnapshotId_idx" ON "Campaign"("lastReadinessSnapshotId");

-- CreateIndex
CREATE INDEX "Campaign_latestLaunchRecordId_idx" ON "Campaign"("latestLaunchRecordId");

-- CreateIndex
CREATE INDEX "CampaignCsvUpload_campaignId_uploadedAt_idx" ON "CampaignCsvUpload"("campaignId", "uploadedAt");

-- CreateIndex
CREATE INDEX "CampaignCsvUpload_uploadedByUserId_uploadedAt_idx" ON "CampaignCsvUpload"("uploadedByUserId", "uploadedAt");

-- CreateIndex
CREATE INDEX "CampaignCandidateDiscoveryConfig_campaignId_updatedAt_idx" ON "CampaignCandidateDiscoveryConfig"("campaignId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProviderCapabilityState_providerKey_key" ON "ProviderCapabilityState"("providerKey");

-- CreateIndex
CREATE INDEX "ProviderCapabilityState_updatedAt_idx" ON "ProviderCapabilityState"("updatedAt");

-- CreateIndex
CREATE INDEX "CampaignReadinessSnapshot_campaignId_computedAt_idx" ON "CampaignReadinessSnapshot"("campaignId", "computedAt");

-- CreateIndex
CREATE INDEX "CampaignReadinessSnapshot_computedAt_idx" ON "CampaignReadinessSnapshot"("computedAt");

-- CreateIndex
CREATE INDEX "CampaignReadinessCheck_readinessSnapshotId_orderIndex_idx" ON "CampaignReadinessCheck"("readinessSnapshotId", "orderIndex");

-- CreateIndex
CREATE INDEX "CampaignReadinessCheck_groupKey_status_idx" ON "CampaignReadinessCheck"("groupKey", "status");

-- CreateIndex
CREATE INDEX "CampaignLaunchRecord_campaignId_createdAt_idx" ON "CampaignLaunchRecord"("campaignId", "createdAt");

-- CreateIndex
CREATE INDEX "CampaignLaunchRecord_launchedByUserId_createdAt_idx" ON "CampaignLaunchRecord"("launchedByUserId", "createdAt");

-- CreateIndex
CREATE INDEX "CampaignLaunchRecord_readinessSnapshotId_idx" ON "CampaignLaunchRecord"("readinessSnapshotId");

-- CreateIndex
CREATE INDEX "LaunchRecordEvent_campaignLaunchRecordId_createdAt_idx" ON "LaunchRecordEvent"("campaignLaunchRecordId", "createdAt");

-- CreateIndex
CREATE INDEX "LaunchRecordEvent_createdAt_idx" ON "LaunchRecordEvent"("createdAt");

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_lastReadinessSnapshotId_fkey" FOREIGN KEY ("lastReadinessSnapshotId") REFERENCES "CampaignReadinessSnapshot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_latestLaunchRecordId_fkey" FOREIGN KEY ("latestLaunchRecordId") REFERENCES "CampaignLaunchRecord"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignCsvUpload" ADD CONSTRAINT "CampaignCsvUpload_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignCsvUpload" ADD CONSTRAINT "CampaignCsvUpload_uploadedByUserId_fkey" FOREIGN KEY ("uploadedByUserId") REFERENCES "OperatorUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignCandidateDiscoveryConfig" ADD CONSTRAINT "CampaignCandidateDiscoveryConfig_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignReadinessSnapshot" ADD CONSTRAINT "CampaignReadinessSnapshot_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignReadinessCheck" ADD CONSTRAINT "CampaignReadinessCheck_readinessSnapshotId_fkey" FOREIGN KEY ("readinessSnapshotId") REFERENCES "CampaignReadinessSnapshot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignLaunchRecord" ADD CONSTRAINT "CampaignLaunchRecord_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignLaunchRecord" ADD CONSTRAINT "CampaignLaunchRecord_launchedByUserId_fkey" FOREIGN KEY ("launchedByUserId") REFERENCES "OperatorUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignLaunchRecord" ADD CONSTRAINT "CampaignLaunchRecord_readinessSnapshotId_fkey" FOREIGN KEY ("readinessSnapshotId") REFERENCES "CampaignReadinessSnapshot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaunchRecordEvent" ADD CONSTRAINT "LaunchRecordEvent_campaignLaunchRecordId_fkey" FOREIGN KEY ("campaignLaunchRecordId") REFERENCES "CampaignLaunchRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;
