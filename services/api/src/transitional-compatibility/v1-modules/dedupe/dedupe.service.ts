import { Injectable } from "@nestjs/common";
import {
  CampaignStatus,
  HandoffStatus,
  SequenceEnrollmentStatus,
  ThreadStatus,
  prisma
} from "@repo/db";
import { SuppressionsService } from "../suppressions/suppressions.service";

export interface SendEligibilityResult {
  eligible: boolean;
  reasons: string[];
}

@Injectable()
export class DedupeService {
  constructor(private readonly suppressionsService: SuppressionsService) {}

  async checkSendEligibility(contactId: string, campaignId: string): Promise<SendEligibilityResult> {
    const reasons = new Set<string>();

    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    const contact = await prisma.contact.findUnique({ where: { id: contactId } });

    if (!campaign || !contact) {
      return {
        eligible: false,
        reasons: ["missing_campaign_or_contact"]
      };
    }

    if (campaign.clientId && campaign.clientId !== contact.clientId) {
      reasons.add("cross_client_contact_campaign");
    }

    if (contact.sendableStatus !== "SENDABLE") {
      reasons.add(`contact_not_sendable:${contact.sendableStatus.toLowerCase()}`);
    }

    const suppressions = await this.suppressionsService.findApplicableSuppressions({
      contactId,
      campaignId,
      clientId: campaign.clientId ?? contact.clientId,
      email: contact.email
    });

    if (suppressions.length > 0) {
      for (const suppression of suppressions) {
        reasons.add(`suppression:${suppression.reason.toLowerCase()}:${suppression.scope.toLowerCase()}`);
      }
      await this.suppressionsService.writeContactBlockedBySuppressionEvent({
        contactId,
        campaignId,
        reasons: Array.from(reasons)
      });
    }

    const hasActiveThread = await prisma.thread.count({
      where: {
        ...(campaign.clientId ? { clientId: campaign.clientId } : {}),
        contactId,
        threadStatus: {
          in: [
            ThreadStatus.AUTOMATED_ACTIVE,
            ThreadStatus.PAUSED_FOR_REVIEW,
            ThreadStatus.HUMAN_OWNED,
            ThreadStatus.AWAITING_PROSPECT_REPLY,
            ThreadStatus.HANDOFF_SCHEDULED
          ]
        }
      }
    });

    if (hasActiveThread > 0) {
      reasons.add("active_thread_exists");
    }

    const hasActiveEnrollment = await prisma.sequenceEnrollment.count({
      where: {
        contactId,
        campaign: {
          ...(campaign.clientId ? { clientId: campaign.clientId } : {})
        },
        status: {
          in: [SequenceEnrollmentStatus.QUEUED, SequenceEnrollmentStatus.ACTIVE, SequenceEnrollmentStatus.PAUSED]
        }
      }
    });

    if (hasActiveEnrollment > 0) {
      reasons.add("active_campaign_conflict");
    }

    const openHandoff = await prisma.handoff.count({
      where: {
        ...(campaign.clientId ? { clientId: campaign.clientId } : {}),
        contactId,
        status: {
          in: [HandoffStatus.PROPOSED, HandoffStatus.SCHEDULED]
        }
      }
    });

    if (openHandoff > 0) {
      reasons.add("open_handoff_exists");
    }

    return {
      eligible: reasons.size === 0,
      reasons: Array.from(reasons)
    };
  }

  async detectAccountDuplicate(input: {
    clientId: string;
    accountName: string;
    websiteOrDomain?: string | null;
    geography: string;
    excludeAccountId?: string;
  }) {
    const normalizedDomain = input.websiteOrDomain ? this.normalizeDomain(input.websiteOrDomain) : null;
    const normalizedName = this.normalizeText(input.accountName);
    const normalizedGeo = this.normalizeText(input.geography);

    const candidates = await prisma.account.findMany({
      where: {
        clientId: input.clientId,
        ...(input.excludeAccountId ? { id: { not: input.excludeAccountId } } : {})
      },
      select: {
        id: true,
        accountName: true,
        websiteOrDomain: true,
        geography: true
      }
    });

    return candidates.find((candidate) => {
      const candidateName = this.normalizeText(candidate.accountName);
      const candidateGeo = this.normalizeText(candidate.geography);
      const candidateDomain = candidate.websiteOrDomain ? this.normalizeDomain(candidate.websiteOrDomain) : null;

      const domainMatch = normalizedDomain !== null && candidateDomain === normalizedDomain;
      const nameAndGeoMatch = candidateName === normalizedName && candidateGeo === normalizedGeo;
      return domainMatch || nameAndGeoMatch;
    });
  }

  async detectContactDuplicate(input: { clientId: string; email: string; excludeContactId?: string }) {
    return prisma.contact.findFirst({
      where: {
        clientId: input.clientId,
        email: this.normalizeEmail(input.email),
        ...(input.excludeContactId ? { id: { not: input.excludeContactId } } : {})
      }
    });
  }

  async detectActiveCampaignConflict(input: { clientId: string; contactId: string; campaignId?: string }) {
    return prisma.sequenceEnrollment.findFirst({
      where: {
        contactId: input.contactId,
        campaign: {
          clientId: input.clientId,
          status: {
            in: [CampaignStatus.APPROVED, CampaignStatus.ACTIVE, CampaignStatus.PAUSED]
          },
          ...(input.campaignId ? { id: { not: input.campaignId } } : {})
        },
        status: {
          in: [SequenceEnrollmentStatus.QUEUED, SequenceEnrollmentStatus.ACTIVE, SequenceEnrollmentStatus.PAUSED]
        }
      }
    });
  }

  private normalizeEmail(value: string): string {
    return value.trim().toLowerCase();
  }

  private normalizeDomain(value: string): string {
    return value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/$/, "");
  }

  private normalizeText(value: string): string {
    return value.trim().toLowerCase().replace(/\s+/g, " ");
  }
}

