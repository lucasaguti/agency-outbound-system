import { Injectable, NotFoundException } from "@nestjs/common";
import type { CompositionContextEnvelope } from "@repo/contracts";
import { prisma } from "@repo/db";
import { CompositionFactAssemblerService } from "./composition-fact-assembler.service";
import { CompositionPolicyService } from "./composition-policy.service";
import { TemplateResolutionService } from "./template-resolution.service";

@Injectable()
export class CompositionContextResolverService {
  constructor(
    private readonly templateResolutionService: TemplateResolutionService,
    private readonly factAssembler: CompositionFactAssemblerService,
    private readonly policyService: CompositionPolicyService
  ) {}

  async resolveEnrollmentStepContext(enrollmentId: string, stepNumber: number): Promise<CompositionContextEnvelope> {
    const enrollment = await prisma.sequenceEnrollment.findUnique({
      where: { id: enrollmentId },
      include: {
        campaign: {
          include: {
            clientProfile: true,
            sequencePreset: true,
            offerProfile: true,
            playbookVersion: true
          }
        },
        contact: true
      }
    });

    if (!enrollment) {
      throw new NotFoundException("Sequence enrollment not found");
    }

    const account = await prisma.account.findUnique({ where: { id: enrollment.contact.accountId } });

    const [contactHypotheses, accountHypotheses, evidenceRefs, priorMessages, thread] = await Promise.all([
      prisma.contactHypothesis.findMany({
        where: {
          clientId: enrollment.campaign.clientId,
          canonicalContactId: enrollment.contact.id
        },
        orderBy: [{ updatedAt: "desc" }],
        take: 5,
        select: {
          title: true,
          location: true,
          confidence: true
        }
      }),
      account
        ? prisma.accountHypothesis.findMany({
            where: {
              clientId: enrollment.campaign.clientId,
              canonicalAccountId: account.id
            },
            orderBy: [{ updatedAt: "desc" }],
            take: 5,
            select: {
              industrySegment: true,
              confidence: true
            }
          })
        : Promise.resolve([]),
      prisma.researchEvidence.findMany({
        where: {
          clientId: enrollment.campaign.clientId,
          campaignId: enrollment.campaignId
        },
        orderBy: [{ createdAt: "desc" }],
        take: 10,
        select: {
          id: true,
          evidenceType: true,
          sourceType: true,
          sourceUrl: true,
          title: true,
          snippet: true,
          capturedAt: true
        }
      }),
      prisma.message.findMany({
        where: {
          sequenceEnrollmentId: enrollment.id
        },
        orderBy: [{ timestamp: "desc" }],
        take: 5,
        select: {
          id: true,
          direction: true,
          subject: true,
          bodyRendered: true,
          timestamp: true,
          status: true
        }
      }),
      prisma.thread.findFirst({
        where: {
          campaignId: enrollment.campaignId,
          contactId: enrollment.contactId
        },
        select: {
          id: true,
          threadStatus: true,
          ownershipType: true,
          lastActivityAt: true
        }
      })
    ]);

    const templateResolution = await this.templateResolutionService.resolveTemplateForStep({
      campaign: enrollment.campaign,
      stepNumber,
      stepDefinitions: enrollment.campaign.sequencePreset.stepDefinitions
    });

    const facts = this.factAssembler.assemble({
      contact: {
        id: enrollment.contact.id,
        firstName: enrollment.contact.firstName,
        lastName: enrollment.contact.lastName,
        email: enrollment.contact.email,
        title: enrollment.contact.title,
        location: enrollment.contact.location,
        accountId: enrollment.contact.accountId
      },
      account: account
        ? {
            id: account.id,
            accountName: account.accountName,
            geography: account.geography,
            websiteOrDomain: account.websiteOrDomain,
            industrySegment: account.industrySegment
          }
        : null,
      contactHypotheses,
      accountHypotheses,
      evidenceRefs: evidenceRefs.map((entry) => ({
        id: entry.id,
        evidenceType: entry.evidenceType,
        sourceType: entry.sourceType,
        sourceUrl: entry.sourceUrl,
        title: entry.title,
        snippet: entry.snippet,
        capturedAt: entry.capturedAt
      }))
    });

    const compositionMode = this.policyService.selectMode({
      compositionPolicy: String((enrollment.campaign as { compositionPolicy?: string }).compositionPolicy ?? "TEMPLATE_ONLY") as
        | "NONE"
        | "TEMPLATE_ONLY"
        | "LLM_BOUNDED"
        | "LLM_PREMIUM",
      personalizationMode: String(enrollment.campaign.personalizationMode ?? "LIGHT") as "MINIMAL" | "LIGHT" | "DEEP"
    });

    return {
      systemContext: {
        runId: `${enrollment.id}:${stepNumber}`,
        schemaVersion: "step54.v1",
        promptVersion: "step54.context.v1",
        compositionMode,
        stepNumber
      },
      campaignContext: {
        campaignId: enrollment.campaign.id,
        campaignName: enrollment.campaign.campaignName,
        personalizationMode: enrollment.campaign.personalizationMode,
        offerProfileId: enrollment.campaign.offerProfileId,
        offerSummary: enrollment.campaign.offerProfile.primaryValueProposition ?? null,
        templateSet: enrollment.campaign.templateSet,
        primaryTemplateIds: this.templateResolutionService.readPrimaryTemplateIds(enrollment.campaign.templateSet),
        clientProfileId: enrollment.campaign.clientProfileId,
        geographyScope: enrollment.campaign.geographyScope,
        icpSummary: enrollment.campaign.icpSummary ?? null
      },
      stepContext: {
        sequencePresetId: enrollment.campaign.sequencePresetId,
        stepDefinition: templateResolution.stepDefinition,
        recommendedTemplateTypes: templateResolution.recommendedTemplateTypes,
        waitDays: templateResolution.waitDays,
        selectedTemplateId: templateResolution.selectedTemplate?.id ?? null,
        selectedTemplateFramework: templateResolution.selectedTemplate
          ? {
              subjectFramework: templateResolution.selectedTemplate.subjectFramework,
              bodyFramework: templateResolution.selectedTemplate.bodyFramework,
              personalizationSupport: templateResolution.selectedTemplate.personalizationModeSupported
            }
          : null,
        resolutionSource: templateResolution.resolutionSource
      },
      sendPolicyContext: {
        allowedSendDays: enrollment.allowedSendDays,
        allowedSendWindowStartLocal:
          enrollment.sendWindowLocalStart ?? enrollment.campaign.clientProfile.allowedSendWindowStartLocal ?? "09:00",
        allowedSendWindowEndLocal:
          enrollment.sendWindowLocalEnd ?? enrollment.campaign.clientProfile.allowedSendWindowEndLocal ?? "17:00",
        recipientTimezone: enrollment.recipientTimezone ?? null,
        throughputPolicy: {
          dailySendCap: enrollment.campaign.dailySendCap,
          maxNewContactsPerDay: enrollment.campaign.clientProfile.maxNewContactsPerDay,
          maxActiveThreads: enrollment.campaign.clientProfile.maxActiveThreads
        },
        riskPolicy: {
          manualReviewThreshold: enrollment.campaign.clientProfile.manualReviewThreshold,
          freezeWindowBlockFlag: enrollment.freezeWindowBlockFlag,
          campaignFreezeDefaultDays: enrollment.campaign.clientProfile.campaignFreezeDefaultDays
        }
      },
      candidateContext: {
        contactId: enrollment.contact.id,
        accountId: account?.id ?? null,
        canonicalContact: {
          id: enrollment.contact.id,
          firstName: enrollment.contact.firstName,
          lastName: enrollment.contact.lastName,
          email: enrollment.contact.email,
          title: enrollment.contact.title,
          location: enrollment.contact.location
        },
        canonicalAccount: account
          ? {
              id: account.id,
              accountName: account.accountName,
              geography: account.geography,
              websiteOrDomain: account.websiteOrDomain,
              industrySegment: account.industrySegment
            }
          : null,
        verifiedFacts: facts.verifiedFacts,
        inferredFacts: facts.inferredFacts,
        missingFacts: facts.missingFacts,
        evidenceRefs: facts.evidenceRefs,
        personalizationRichness: facts.personalizationRichness
      },
      safetyContext: {
        requiredFields: ["contact.firstName", "contact.email", "account.accountName"],
        bannedClaimClasses: [
          "unnamed_initiatives",
          "private_metrics",
          "undisclosed_internal_tooling",
          "undisclosed_headcount_or_revenue"
        ],
        maxSubjectLength: 120,
        maxBodyLength: 2200,
        fallbackAllowed: true,
        reviewRequiredOnFailure: true
      },
      priorInteractionContext: {
        priorMessagesAllowed: true,
        priorMessageSummary:
          priorMessages.length > 0
            ? priorMessages
                .map((message) => `${message.direction}:${message.subject ?? "(no-subject)"}`)
                .join(" | ")
            : null,
        threadState: thread
          ? {
              id: thread.id,
              threadStatus: thread.threadStatus,
              ownershipType: thread.ownershipType,
              lastActivityAt: thread.lastActivityAt
            }
          : null
      }
    };
  }
}

