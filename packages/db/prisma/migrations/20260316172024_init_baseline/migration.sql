-- CreateEnum
CREATE TYPE "PlaybookStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "PlaybookVersionStatus" AS ENUM ('DRAFT', 'APPROVED', 'DEPRECATED');

-- CreateEnum
CREATE TYPE "TemplateStatus" AS ENUM ('DRAFT', 'APPROVED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "TemplateType" AS ENUM ('FIRST_TOUCH', 'FOLLOW_UP_1', 'FOLLOW_UP_2', 'FOLLOW_UP_3', 'BREAKUP', 'MANUAL_REPLY_SUGGESTION');

-- CreateEnum
CREATE TYPE "SequencePresetStatus" AS ENUM ('DRAFT', 'APPROVED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ClientStatus" AS ENUM ('ONBOARDING', 'ACTIVE', 'PAUSED', 'INACTIVE');

-- CreateEnum
CREATE TYPE "CommercialModelType" AS ENUM ('BASE_PLUS_HANDOFF', 'PILOT', 'FIXED_FEE');

-- CreateEnum
CREATE TYPE "SendingIdentityDomainType" AS ENUM ('SENDING_SUBDOMAIN', 'REPLY_PARSE_SUBDOMAIN');

-- CreateEnum
CREATE TYPE "SendingIdentityStatus" AS ENUM ('PROVISIONING', 'AUTHENTICATED', 'WARMING', 'ACTIVE', 'PAUSED', 'FAILED');

-- CreateEnum
CREATE TYPE "WarmupState" AS ENUM ('NOT_STARTED', 'WARMING', 'WARMED');

-- CreateEnum
CREATE TYPE "ReputationStatus" AS ENUM ('NORMAL', 'WARNING', 'CRITICAL');

-- CreateEnum
CREATE TYPE "OfferStatus" AS ENUM ('DRAFT', 'APPROVED', 'REJECTED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "OfferType" AS ENUM ('OUTCOME_BASED', 'AUDIT', 'ASSESSMENT', 'RISK_REVERSAL', 'PERFORMANCE_BASED', 'INTRO_OFFER');

-- CreateEnum
CREATE TYPE "OfferReadinessStatus" AS ENUM ('PENDING', 'APPROVED', 'REVISION_REQUIRED');

-- CreateEnum
CREATE TYPE "CampaignStatus" AS ENUM ('DRAFT', 'AWAITING_LAUNCH_CHECKS', 'APPROVED', 'ACTIVE', 'PAUSED', 'COMPLETED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "PersonalizationMode" AS ENUM ('MINIMAL', 'LIGHT', 'DEEP');

-- CreateEnum
CREATE TYPE "EvaluationWindowStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'OVERRIDDEN');

-- CreateEnum
CREATE TYPE "CopyReviewStatus" AS ENUM ('PASS', 'WARNING', 'FAIL');

-- CreateEnum
CREATE TYPE "LeadPoolWarningStatus" AS ENUM ('NORMAL', 'WATCH', 'CONSTRAINED', 'EXHAUSTED');

-- CreateEnum
CREATE TYPE "FitStatus" AS ENUM ('UNKNOWN', 'IN_FIT', 'OUT_OF_FIT', 'EXCLUDED');

-- CreateEnum
CREATE TYPE "ContactSendableStatus" AS ENUM ('PENDING_REVIEW', 'SENDABLE', 'SUPPRESSED', 'DISQUALIFIED', 'INVALID');

-- CreateEnum
CREATE TYPE "QualificationResult" AS ENUM ('APPROVED', 'REJECTED', 'REVIEW_REQUIRED');

-- CreateEnum
CREATE TYPE "SequenceEnrollmentStatus" AS ENUM ('QUEUED', 'ACTIVE', 'PAUSED', 'COMPLETED', 'STOPPED_ON_REPLY', 'STOPPED_ON_BOUNCE', 'STOPPED_ON_SUPPRESSION', 'FAILED');

-- CreateEnum
CREATE TYPE "MessageDirection" AS ENUM ('OUTBOUND', 'INBOUND');

-- CreateEnum
CREATE TYPE "MessageType" AS ENUM ('AUTOMATED', 'MANUAL', 'REPLY', 'SYSTEM');

-- CreateEnum
CREATE TYPE "MessageStatus" AS ENUM ('DRAFTED', 'QUEUED', 'SENT', 'DELIVERED', 'BOUNCED', 'DROPPED', 'REPLIED_TO', 'FAILED');

-- CreateEnum
CREATE TYPE "SubjectStyle" AS ENUM ('LOWERCASE', 'TITLE_CASE', 'OTHER');

-- CreateEnum
CREATE TYPE "ThreadStatus" AS ENUM ('AUTOMATED_ACTIVE', 'PAUSED_FOR_REVIEW', 'HUMAN_OWNED', 'AWAITING_PROSPECT_REPLY', 'HANDOFF_SCHEDULED', 'HANDOFF_HELD', 'CLOSED_WON', 'CLOSED_LOST', 'SUPPRESSED');

-- CreateEnum
CREATE TYPE "ThreadOwnershipType" AS ENUM ('SYSTEM', 'OPERATOR');

-- CreateEnum
CREATE TYPE "ReplySlaStatus" AS ENUM ('UNDER_SLA', 'NEARING_BREACH', 'BREACHED');

-- CreateEnum
CREATE TYPE "ReplyClassification" AS ENUM ('POSITIVE', 'REFERRAL', 'OBJECTION', 'OUT_OF_OFFICE', 'UNSUBSCRIBE', 'WRONG_PERSON', 'AMBIGUOUS', 'EXISTING_CUSTOMER', 'DUPLICATE');

-- CreateEnum
CREATE TYPE "ClassificationSource" AS ENUM ('AUTOMATIC', 'MANUAL');

-- CreateEnum
CREATE TYPE "TakeoverStatus" AS ENUM ('PENDING', 'ASSIGNED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "PriorityLevel" AS ENUM ('NORMAL', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "ReplySLARecordStatus" AS ENUM ('ACTIVE', 'RESPONDED_IN_TIME', 'BREACHED', 'WAIVED');

-- CreateEnum
CREATE TYPE "HandoffStatus" AS ENUM ('PROPOSED', 'SCHEDULED', 'HELD', 'DISQUALIFIED', 'CANCELED', 'NO_SHOW', 'CLOSED_NO_ACTION');

-- CreateEnum
CREATE TYPE "HandoffQualificationStatus" AS ENUM ('QUALIFIED', 'UNQUALIFIED', 'PENDING_REVIEW');

-- CreateEnum
CREATE TYPE "SuppressionScope" AS ENUM ('GLOBAL', 'CLIENT', 'CAMPAIGN');

-- CreateEnum
CREATE TYPE "SuppressionReason" AS ENUM ('HARD_BOUNCE', 'SPAM_COMPLAINT', 'DO_NOT_CONTACT', 'UNSUBSCRIBE', 'EXISTING_CUSTOMER', 'DUPLICATE', 'EXCLUDED_ACCOUNT', 'COOLDOWN', 'LEGAL_REQUEST', 'INVALID_EMAIL');

-- CreateEnum
CREATE TYPE "EventSource" AS ENUM ('SENDGRID_EVENT_WEBHOOK', 'SENDGRID_INBOUND_PARSE', 'OPERATOR_ACTION', 'SYSTEM_RULE', 'SCHEDULED_JOB');

-- CreateEnum
CREATE TYPE "WeeklyReportDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- CreateEnum
CREATE TYPE "WeeklyReportScope" AS ENUM ('CLIENT', 'INTERNAL');

-- CreateEnum
CREATE TYPE "OperatorRole" AS ENUM ('ADMIN', 'OPERATOR', 'ANALYST');

-- CreateEnum
CREATE TYPE "OperatorStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "ClientUserRole" AS ENUM ('VIEWER', 'APPROVER', 'MANAGER');

-- CreateEnum
CREATE TYPE "ClientUserStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateTable
CREATE TABLE "IndustryPlaybook" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "industryName" TEXT NOT NULL,
    "status" "PlaybookStatus" NOT NULL,
    "defaultHandoffType" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IndustryPlaybook_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlaybookVersion" (
    "id" TEXT NOT NULL,
    "playbookId" TEXT NOT NULL,
    "versionLabel" TEXT NOT NULL,
    "status" "PlaybookVersionStatus" NOT NULL,
    "handoffType" TEXT NOT NULL,
    "qualificationRuleset" JSONB,
    "exclusionRuleset" JSONB,
    "sequenceRuleset" JSONB,
    "replyTaxonomy" JSONB,
    "reportingDefaults" JSONB,
    "copyQaRuleset" JSONB,
    "offerQaRuleset" JSONB,
    "icpQaRuleset" JSONB,
    "defaultSequencePresetId" TEXT,
    "benchmarkProfileId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlaybookVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Template" (
    "id" TEXT NOT NULL,
    "playbookId" TEXT NOT NULL,
    "templateName" TEXT NOT NULL,
    "templateType" "TemplateType" NOT NULL,
    "status" "TemplateStatus" NOT NULL,
    "subjectFramework" TEXT,
    "bodyFramework" TEXT NOT NULL,
    "usageNotes" TEXT,
    "offerAngle" TEXT,
    "personaAngle" TEXT,
    "industryContext" TEXT,
    "recommendedWordCountMin" INTEGER,
    "recommendedWordCountMax" INTEGER,
    "lowercaseSubjectRecommended" BOOLEAN NOT NULL DEFAULT true,
    "maxIdeasAllowed" INTEGER NOT NULL DEFAULT 1,
    "ctaStyle" TEXT,
    "personalizationModeSupported" "PersonalizationMode",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SequencePreset" (
    "id" TEXT NOT NULL,
    "playbookId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" "SequencePresetStatus" NOT NULL,
    "stepCount" INTEGER NOT NULL,
    "stepDefinitions" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SequencePreset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IndustryBenchmarkProfile" (
    "id" TEXT NOT NULL,
    "playbookId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "replyRateLow" DOUBLE PRECISION,
    "replyRateHigh" DOUBLE PRECISION,
    "positiveReplyRateLow" DOUBLE PRECISION,
    "positiveReplyRateHigh" DOUBLE PRECISION,
    "qualifiedReplyRateLow" DOUBLE PRECISION,
    "qualifiedReplyRateHigh" DOUBLE PRECISION,
    "expectedHandoffRateLow" DOUBLE PRECISION,
    "expectedHandoffRateHigh" DOUBLE PRECISION,
    "expectedDaysToSignal" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IndustryBenchmarkProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OfferProfile" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "playbookId" TEXT NOT NULL,
    "offerName" TEXT NOT NULL,
    "status" "OfferStatus" NOT NULL,
    "offerType" "OfferType" NOT NULL,
    "targetOutcome" TEXT NOT NULL,
    "timeframe" TEXT,
    "mechanism" TEXT NOT NULL,
    "differentiator" TEXT NOT NULL,
    "primaryCta" TEXT NOT NULL,
    "primaryValueProposition" TEXT NOT NULL,
    "riskReversalTerms" TEXT,
    "proofPoints" JSONB,
    "pricingModelSummary" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfferProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OfferReadinessReview" (
    "id" TEXT NOT NULL,
    "offerProfileId" TEXT NOT NULL,
    "reviewStatus" "OfferReadinessStatus" NOT NULL,
    "specificOutcomePresent" BOOLEAN NOT NULL DEFAULT false,
    "timeframePresent" BOOLEAN NOT NULL DEFAULT false,
    "mechanismPresent" BOOLEAN NOT NULL DEFAULT false,
    "differentiatorPresent" BOOLEAN NOT NULL DEFAULT false,
    "riskReversalPresent" BOOLEAN NOT NULL DEFAULT false,
    "ctaLowFriction" BOOLEAN NOT NULL DEFAULT false,
    "coldRelevanceScore" DOUBLE PRECISION,
    "reviewNotes" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfferReadinessReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Client" (
    "id" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "status" "ClientStatus" NOT NULL,
    "industryPlaybookId" TEXT,
    "primaryContactName" TEXT NOT NULL,
    "primaryContactEmail" TEXT NOT NULL,
    "commercialModelType" "CommercialModelType",
    "estimatedMonthlyContractValue" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientProfile" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "serviceGeographies" JSONB,
    "excludedGeographies" JSONB,
    "approvedServiceTypes" JSONB,
    "excludedServiceTypes" JSONB,
    "approvedAccountTypes" JSONB,
    "excludedAccountTypes" JSONB,
    "buyerRoleTargets" JSONB,
    "offerSummary" TEXT,
    "handoffOwner" TEXT,
    "replyOwner" TEXT,
    "activeFlag" BOOLEAN NOT NULL DEFAULT true,
    "maxNewContactsPerDay" INTEGER,
    "maxTouchesPerContact" INTEGER,
    "maxActiveThreads" INTEGER,
    "maxContactsPerAccountWindow" INTEGER,
    "cooldownDaysNoReply" INTEGER,
    "cooldownDaysClosedLost" INTEGER,
    "cooldownDaysDisqualified" INTEGER,
    "manualReviewThreshold" DOUBLE PRECISION,
    "defaultPersonalizationMode" "PersonalizationMode" NOT NULL DEFAULT 'LIGHT',
    "replySlaMinutes" INTEGER NOT NULL DEFAULT 20,
    "allowedSendDays" TEXT[] DEFAULT ARRAY['TUESDAY', 'WEDNESDAY', 'THURSDAY']::TEXT[],
    "allowedSendWindowStartLocal" TEXT,
    "allowedSendWindowEndLocal" TEXT,
    "campaignFreezeDefaultDays" INTEGER NOT NULL DEFAULT 14,
    "campaignFreezeDefaultMinSent" INTEGER NOT NULL DEFAULT 200,
    "highValueAccountDefinition" JSONB,
    "leadPoolWarningThreshold" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SendingIdentity" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "domainType" "SendingIdentityDomainType" NOT NULL,
    "domainName" TEXT NOT NULL,
    "fromName" TEXT NOT NULL,
    "fromEmail" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "status" "SendingIdentityStatus" NOT NULL,
    "spfStatus" BOOLEAN NOT NULL DEFAULT false,
    "dkimStatus" BOOLEAN NOT NULL DEFAULT false,
    "dmarcStatus" BOOLEAN NOT NULL DEFAULT false,
    "unsubscribeMode" TEXT,
    "complaintThreshold" DOUBLE PRECISION,
    "bounceThreshold" DOUBLE PRECISION,
    "dailySafeSendCap" INTEGER,
    "warmupState" "WarmupState" NOT NULL DEFAULT 'NOT_STARTED',
    "reputationStatus" "ReputationStatus" NOT NULL DEFAULT 'NORMAL',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SendingIdentity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Campaign" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "clientProfileId" TEXT NOT NULL,
    "playbookVersionId" TEXT NOT NULL,
    "offerProfileId" TEXT NOT NULL,
    "sequencePresetId" TEXT NOT NULL,
    "campaignName" TEXT NOT NULL,
    "status" "CampaignStatus" NOT NULL,
    "icpDefinition" JSONB,
    "icpSummary" TEXT NOT NULL,
    "offerDefinitionSnapshot" JSONB,
    "geographyScope" JSONB,
    "handoffType" TEXT NOT NULL,
    "personalizationMode" "PersonalizationMode" NOT NULL DEFAULT 'LIGHT',
    "templateSet" JSONB,
    "dailySendCap" INTEGER,
    "launchDate" TIMESTAMP(3),
    "minimumEvaluationDays" INTEGER NOT NULL DEFAULT 14,
    "minimumEvaluationSentCount" INTEGER NOT NULL DEFAULT 200,
    "freezeUntilAt" TIMESTAMP(3),
    "launchHypothesis" TEXT,
    "successMetricDefinition" TEXT,
    "reviewDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignEvaluationWindow" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "status" "EvaluationWindowStatus" NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "minimumSentThreshold" INTEGER NOT NULL,
    "currentSentCount" INTEGER NOT NULL DEFAULT 0,
    "overrideReason" TEXT,
    "overriddenBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignEvaluationWindow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignCopyReview" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "templateId" TEXT,
    "reviewStatus" "CopyReviewStatus" NOT NULL,
    "wordCount" INTEGER,
    "subjectLowercaseFlag" BOOLEAN,
    "singleIdeaFlag" BOOLEAN,
    "questionCtaFlag" BOOLEAN,
    "genericOpeningFlag" BOOLEAN,
    "multiValuePropFlag" BOOLEAN,
    "lengthWarningFlag" BOOLEAN,
    "notes" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignCopyReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignEconomicsSnapshot" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "emailsSent" INTEGER NOT NULL DEFAULT 0,
    "infraCostEstimate" DECIMAL(10,2),
    "dataCostEstimate" DECIMAL(10,2),
    "verificationCostEstimate" DECIMAL(10,2),
    "toolingCostEstimate" DECIMAL(10,2),
    "estimatedTotalCost" DECIMAL(10,2),
    "replyCount" INTEGER NOT NULL DEFAULT 0,
    "qualifiedReplyCount" INTEGER NOT NULL DEFAULT 0,
    "handoffCount" INTEGER NOT NULL DEFAULT 0,
    "estimatedCostPerReply" DECIMAL(10,2),
    "estimatedCostPerQualifiedReply" DECIMAL(10,2),
    "estimatedCostPerHandoff" DECIMAL(10,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignEconomicsSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadPoolSnapshot" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estimatedTotalAccountsInScope" INTEGER,
    "accountsContactedCount" INTEGER NOT NULL DEFAULT 0,
    "accountsRemainingEstimate" INTEGER,
    "contactsContactedCount" INTEGER NOT NULL DEFAULT 0,
    "contactsRemainingEstimate" INTEGER,
    "replySaturationIndicator" DOUBLE PRECISION,
    "cooldownPopulationCount" INTEGER NOT NULL DEFAULT 0,
    "warningStatus" "LeadPoolWarningStatus" NOT NULL DEFAULT 'NORMAL',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeadPoolSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "initialCampaignId" TEXT,
    "accountName" TEXT NOT NULL,
    "websiteOrDomain" TEXT,
    "geography" TEXT NOT NULL,
    "accountType" TEXT NOT NULL,
    "industrySegment" TEXT,
    "fitStatus" "FitStatus" NOT NULL DEFAULT 'UNKNOWN',
    "sourceProvenance" JSONB,
    "highValueAccountFlag" BOOLEAN NOT NULL DEFAULT false,
    "triggerContext" JSONB,
    "accountPriorityScore" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contact" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT,
    "email" TEXT NOT NULL,
    "buyerRoleClassification" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "sourceProvenance" JSONB,
    "confidenceScore" DOUBLE PRECISION,
    "sendableStatus" "ContactSendableStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "personalizationModeRequired" "PersonalizationMode",
    "highValueContactFlag" BOOLEAN NOT NULL DEFAULT false,
    "timezone" TEXT,
    "title" TEXT,
    "phone" TEXT,
    "linkedinUrl" TEXT,
    "personalizationNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadQualificationRecord" (
    "id" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "qualificationResult" "QualificationResult" NOT NULL,
    "icpMatchFlags" JSONB,
    "exclusionFlags" JSONB,
    "dedupeFlags" JSONB,
    "suppressionFlags" JSONB,
    "reviewReason" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "icpSpecificityScore" DOUBLE PRECISION,
    "offerFitScore" DOUBLE PRECISION,
    "personalizationReadinessScore" DOUBLE PRECISION,
    "autoApprovalReason" TEXT,
    "manualReviewReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeadQualificationRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SequenceEnrollment" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "sendingIdentityId" TEXT NOT NULL,
    "status" "SequenceEnrollmentStatus" NOT NULL,
    "currentStepNumber" INTEGER NOT NULL DEFAULT 0,
    "maxSteps" INTEGER NOT NULL,
    "nextSendAt" TIMESTAMP(3),
    "lastSendAt" TIMESTAMP(3),
    "sendWindowLocalStart" TEXT,
    "sendWindowLocalEnd" TEXT,
    "allowedSendDays" TEXT[] DEFAULT ARRAY['TUESDAY', 'WEDNESDAY', 'THURSDAY']::TEXT[],
    "recipientTimezone" TEXT,
    "freezeWindowBlockFlag" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SequenceEnrollment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Thread" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "threadStatus" "ThreadStatus" NOT NULL,
    "ownershipType" "ThreadOwnershipType" NOT NULL,
    "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "replySlaStatus" "ReplySlaStatus",
    "assignedOperatorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Thread_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "sequenceEnrollmentId" TEXT,
    "direction" "MessageDirection" NOT NULL,
    "messageType" "MessageType" NOT NULL,
    "sendingIdentityId" TEXT,
    "subject" TEXT NOT NULL,
    "bodyRendered" TEXT NOT NULL,
    "status" "MessageStatus" NOT NULL,
    "providerMessageId" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "templateId" TEXT,
    "attachmentsPresent" BOOLEAN NOT NULL DEFAULT false,
    "rawPayloadReference" TEXT,
    "wordCount" INTEGER,
    "subjectStyle" "SubjectStyle",
    "ideaCountEstimate" INTEGER,
    "ctaType" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reply" (
    "id" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "replyClassification" "ReplyClassification" NOT NULL,
    "classificationSource" "ClassificationSource" NOT NULL,
    "requiresHumanTakeover" BOOLEAN NOT NULL DEFAULT true,
    "takeoverStatus" "TakeoverStatus" NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "responseDueAt" TIMESTAMP(3),
    "priorityLevel" "PriorityLevel" NOT NULL DEFAULT 'NORMAL',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Reply_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReplySLARecord" (
    "id" TEXT NOT NULL,
    "replyId" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "slaMinutes" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "respondedAt" TIMESTAMP(3),
    "status" "ReplySLARecordStatus" NOT NULL,
    "assignedOperatorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReplySLARecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Handoff" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "contactId" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "sourceReplyId" TEXT,
    "handoffType" TEXT NOT NULL,
    "status" "HandoffStatus" NOT NULL,
    "qualificationStatus" "HandoffQualificationStatus" NOT NULL,
    "scheduledAt" TIMESTAMP(3),
    "heldAt" TIMESTAMP(3),
    "disqualificationReason" TEXT,
    "notes" TEXT,
    "manualEntryFlag" BOOLEAN NOT NULL DEFAULT true,
    "clientVisibleFlag" BOOLEAN NOT NULL DEFAULT true,
    "updatedBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Handoff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SuppressionRecord" (
    "id" TEXT NOT NULL,
    "scope" "SuppressionScope" NOT NULL,
    "clientId" TEXT,
    "campaignId" TEXT,
    "contactId" TEXT,
    "email" TEXT,
    "reason" "SuppressionReason" NOT NULL,
    "activeFlag" BOOLEAN NOT NULL DEFAULT true,
    "cooldownEndsAt" TIMESTAMP(3),
    "sourceCampaignId" TEXT,
    "sourceThreadId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SuppressionRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventLedgerEntry" (
    "id" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "eventSource" "EventSource" NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "normalizedPayload" JSONB,
    "rawPayloadReference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventLedgerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeeklyReport" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "reportingPeriodStart" TIMESTAMP(3) NOT NULL,
    "reportingPeriodEnd" TIMESTAMP(3) NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deliveryStatus" "WeeklyReportDeliveryStatus" NOT NULL,
    "scope" "WeeklyReportScope" NOT NULL,
    "artifactUrl" TEXT,
    "summarySnapshot" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeeklyReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OperatorUser" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "OperatorRole" NOT NULL,
    "status" "OperatorStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OperatorUser_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientUser" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "ClientUserRole" NOT NULL,
    "status" "ClientUserStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientUser_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IndustryPlaybook_slug_key" ON "IndustryPlaybook"("slug");

-- CreateIndex
CREATE INDEX "IndustryPlaybook_industryName_status_idx" ON "IndustryPlaybook"("industryName", "status");

-- CreateIndex
CREATE INDEX "PlaybookVersion_playbookId_status_idx" ON "PlaybookVersion"("playbookId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PlaybookVersion_playbookId_versionLabel_key" ON "PlaybookVersion"("playbookId", "versionLabel");

-- CreateIndex
CREATE INDEX "Template_playbookId_templateType_status_idx" ON "Template"("playbookId", "templateType", "status");

-- CreateIndex
CREATE INDEX "SequencePreset_playbookId_status_idx" ON "SequencePreset"("playbookId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "SequencePreset_playbookId_name_key" ON "SequencePreset"("playbookId", "name");

-- CreateIndex
CREATE INDEX "IndustryBenchmarkProfile_playbookId_idx" ON "IndustryBenchmarkProfile"("playbookId");

-- CreateIndex
CREATE UNIQUE INDEX "IndustryBenchmarkProfile_playbookId_name_key" ON "IndustryBenchmarkProfile"("playbookId", "name");

-- CreateIndex
CREATE INDEX "OfferProfile_clientId_status_idx" ON "OfferProfile"("clientId", "status");

-- CreateIndex
CREATE INDEX "OfferReadinessReview_offerProfileId_reviewStatus_idx" ON "OfferReadinessReview"("offerProfileId", "reviewStatus");

-- CreateIndex
CREATE INDEX "Client_status_idx" ON "Client"("status");

-- CreateIndex
CREATE INDEX "ClientProfile_clientId_activeFlag_idx" ON "ClientProfile"("clientId", "activeFlag");

-- CreateIndex
CREATE INDEX "SendingIdentity_clientId_status_idx" ON "SendingIdentity"("clientId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "SendingIdentity_clientId_fromEmail_key" ON "SendingIdentity"("clientId", "fromEmail");

-- CreateIndex
CREATE INDEX "Campaign_clientId_status_idx" ON "Campaign"("clientId", "status");

-- CreateIndex
CREATE INDEX "Campaign_status_idx" ON "Campaign"("status");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignEvaluationWindow_campaignId_key" ON "CampaignEvaluationWindow"("campaignId");

-- CreateIndex
CREATE INDEX "CampaignCopyReview_campaignId_reviewStatus_idx" ON "CampaignCopyReview"("campaignId", "reviewStatus");

-- CreateIndex
CREATE INDEX "CampaignEconomicsSnapshot_campaignId_periodStart_periodEnd_idx" ON "CampaignEconomicsSnapshot"("campaignId", "periodStart", "periodEnd");

-- CreateIndex
CREATE INDEX "LeadPoolSnapshot_campaignId_capturedAt_idx" ON "LeadPoolSnapshot"("campaignId", "capturedAt");

-- CreateIndex
CREATE INDEX "Account_clientId_geography_idx" ON "Account"("clientId", "geography");

-- CreateIndex
CREATE INDEX "Contact_accountId_buyerRoleClassification_idx" ON "Contact"("accountId", "buyerRoleClassification");

-- CreateIndex
CREATE UNIQUE INDEX "Contact_clientId_email_key" ON "Contact"("clientId", "email");

-- CreateIndex
CREATE INDEX "LeadQualificationRecord_campaignId_qualificationResult_idx" ON "LeadQualificationRecord"("campaignId", "qualificationResult");

-- CreateIndex
CREATE INDEX "SequenceEnrollment_campaignId_status_nextSendAt_idx" ON "SequenceEnrollment"("campaignId", "status", "nextSendAt");

-- CreateIndex
CREATE INDEX "SequenceEnrollment_nextSendAt_idx" ON "SequenceEnrollment"("nextSendAt");

-- CreateIndex
CREATE INDEX "Thread_campaignId_threadStatus_idx" ON "Thread"("campaignId", "threadStatus");

-- CreateIndex
CREATE INDEX "Thread_contactId_lastActivityAt_idx" ON "Thread"("contactId", "lastActivityAt");

-- CreateIndex
CREATE UNIQUE INDEX "Message_providerMessageId_key" ON "Message"("providerMessageId");

-- CreateIndex
CREATE INDEX "Message_threadId_timestamp_idx" ON "Message"("threadId", "timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "Reply_messageId_key" ON "Reply"("messageId");

-- CreateIndex
CREATE INDEX "Reply_threadId_timestamp_idx" ON "Reply"("threadId", "timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "ReplySLARecord_replyId_key" ON "ReplySLARecord"("replyId");

-- CreateIndex
CREATE INDEX "ReplySLARecord_campaignId_status_dueAt_idx" ON "ReplySLARecord"("campaignId", "status", "dueAt");

-- CreateIndex
CREATE INDEX "ReplySLARecord_dueAt_idx" ON "ReplySLARecord"("dueAt");

-- CreateIndex
CREATE INDEX "Handoff_campaignId_status_qualificationStatus_idx" ON "Handoff"("campaignId", "status", "qualificationStatus");

-- CreateIndex
CREATE INDEX "SuppressionRecord_scope_activeFlag_idx" ON "SuppressionRecord"("scope", "activeFlag");

-- CreateIndex
CREATE INDEX "SuppressionRecord_email_idx" ON "SuppressionRecord"("email");

-- CreateIndex
CREATE INDEX "EventLedgerEntry_entityType_entityId_timestamp_idx" ON "EventLedgerEntry"("entityType", "entityId", "timestamp");

-- CreateIndex
CREATE INDEX "EventLedgerEntry_eventType_eventSource_timestamp_idx" ON "EventLedgerEntry"("eventType", "eventSource", "timestamp");

-- CreateIndex
CREATE INDEX "WeeklyReport_clientId_reportingPeriodStart_reportingPeriodE_idx" ON "WeeklyReport"("clientId", "reportingPeriodStart", "reportingPeriodEnd");

-- CreateIndex
CREATE UNIQUE INDEX "OperatorUser_email_key" ON "OperatorUser"("email");

-- CreateIndex
CREATE INDEX "ClientUser_clientId_status_idx" ON "ClientUser"("clientId", "status");

-- AddForeignKey
ALTER TABLE "PlaybookVersion" ADD CONSTRAINT "PlaybookVersion_playbookId_fkey" FOREIGN KEY ("playbookId") REFERENCES "IndustryPlaybook"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlaybookVersion" ADD CONSTRAINT "PlaybookVersion_defaultSequencePresetId_fkey" FOREIGN KEY ("defaultSequencePresetId") REFERENCES "SequencePreset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlaybookVersion" ADD CONSTRAINT "PlaybookVersion_benchmarkProfileId_fkey" FOREIGN KEY ("benchmarkProfileId") REFERENCES "IndustryBenchmarkProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Template" ADD CONSTRAINT "Template_playbookId_fkey" FOREIGN KEY ("playbookId") REFERENCES "IndustryPlaybook"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SequencePreset" ADD CONSTRAINT "SequencePreset_playbookId_fkey" FOREIGN KEY ("playbookId") REFERENCES "IndustryPlaybook"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IndustryBenchmarkProfile" ADD CONSTRAINT "IndustryBenchmarkProfile_playbookId_fkey" FOREIGN KEY ("playbookId") REFERENCES "IndustryPlaybook"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfferProfile" ADD CONSTRAINT "OfferProfile_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfferProfile" ADD CONSTRAINT "OfferProfile_playbookId_fkey" FOREIGN KEY ("playbookId") REFERENCES "IndustryPlaybook"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfferReadinessReview" ADD CONSTRAINT "OfferReadinessReview_offerProfileId_fkey" FOREIGN KEY ("offerProfileId") REFERENCES "OfferProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Client" ADD CONSTRAINT "Client_industryPlaybookId_fkey" FOREIGN KEY ("industryPlaybookId") REFERENCES "IndustryPlaybook"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientProfile" ADD CONSTRAINT "ClientProfile_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SendingIdentity" ADD CONSTRAINT "SendingIdentity_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_clientProfileId_fkey" FOREIGN KEY ("clientProfileId") REFERENCES "ClientProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_playbookVersionId_fkey" FOREIGN KEY ("playbookVersionId") REFERENCES "PlaybookVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_offerProfileId_fkey" FOREIGN KEY ("offerProfileId") REFERENCES "OfferProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_sequencePresetId_fkey" FOREIGN KEY ("sequencePresetId") REFERENCES "SequencePreset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignEvaluationWindow" ADD CONSTRAINT "CampaignEvaluationWindow_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignCopyReview" ADD CONSTRAINT "CampaignCopyReview_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignCopyReview" ADD CONSTRAINT "CampaignCopyReview_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "Template"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignEconomicsSnapshot" ADD CONSTRAINT "CampaignEconomicsSnapshot_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadPoolSnapshot" ADD CONSTRAINT "LeadPoolSnapshot_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_initialCampaignId_fkey" FOREIGN KEY ("initialCampaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadQualificationRecord" ADD CONSTRAINT "LeadQualificationRecord_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadQualificationRecord" ADD CONSTRAINT "LeadQualificationRecord_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SequenceEnrollment" ADD CONSTRAINT "SequenceEnrollment_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SequenceEnrollment" ADD CONSTRAINT "SequenceEnrollment_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SequenceEnrollment" ADD CONSTRAINT "SequenceEnrollment_sendingIdentityId_fkey" FOREIGN KEY ("sendingIdentityId") REFERENCES "SendingIdentity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Thread" ADD CONSTRAINT "Thread_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Thread" ADD CONSTRAINT "Thread_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Thread" ADD CONSTRAINT "Thread_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Thread" ADD CONSTRAINT "Thread_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Thread" ADD CONSTRAINT "Thread_assignedOperatorId_fkey" FOREIGN KEY ("assignedOperatorId") REFERENCES "OperatorUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "Thread"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_sequenceEnrollmentId_fkey" FOREIGN KEY ("sequenceEnrollmentId") REFERENCES "SequenceEnrollment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_sendingIdentityId_fkey" FOREIGN KEY ("sendingIdentityId") REFERENCES "SendingIdentity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "Template"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reply" ADD CONSTRAINT "Reply_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "Thread"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reply" ADD CONSTRAINT "Reply_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReplySLARecord" ADD CONSTRAINT "ReplySLARecord_replyId_fkey" FOREIGN KEY ("replyId") REFERENCES "Reply"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReplySLARecord" ADD CONSTRAINT "ReplySLARecord_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "Thread"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReplySLARecord" ADD CONSTRAINT "ReplySLARecord_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReplySLARecord" ADD CONSTRAINT "ReplySLARecord_assignedOperatorId_fkey" FOREIGN KEY ("assignedOperatorId") REFERENCES "OperatorUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Handoff" ADD CONSTRAINT "Handoff_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Handoff" ADD CONSTRAINT "Handoff_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Handoff" ADD CONSTRAINT "Handoff_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Handoff" ADD CONSTRAINT "Handoff_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Handoff" ADD CONSTRAINT "Handoff_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "Thread"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Handoff" ADD CONSTRAINT "Handoff_sourceReplyId_fkey" FOREIGN KEY ("sourceReplyId") REFERENCES "Reply"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SuppressionRecord" ADD CONSTRAINT "SuppressionRecord_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SuppressionRecord" ADD CONSTRAINT "SuppressionRecord_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SuppressionRecord" ADD CONSTRAINT "SuppressionRecord_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyReport" ADD CONSTRAINT "WeeklyReport_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientUser" ADD CONSTRAINT "ClientUser_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
