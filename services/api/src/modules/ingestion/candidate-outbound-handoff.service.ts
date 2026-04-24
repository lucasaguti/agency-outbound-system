import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";

@Injectable()
export class CandidateOutboundHandoffService {
  async handoffContactHypothesis(contactHypothesisId: string, context: TenantRequestContext) {
    const hypothesis = await prisma.contactHypothesis.findUnique({ where: { id: contactHypothesisId } });
    if (!hypothesis) {
      throw new NotFoundException("Contact hypothesis not found");
    }
    if (hypothesis.status !== "SENDABLE_APPROVED") {
      throw new BadRequestException("candidate_not_sendable_approved");
    }
    if (!hypothesis.campaignId) {
      throw new BadRequestException("campaign_required_for_handoff");
    }
    if (!hypothesis.canonicalContactId) {
      throw new BadRequestException("missing_canonical_contact");
    }

    const campaign = await prisma.campaign.findUnique({ where: { id: hypothesis.campaignId } });
    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    const contact = await prisma.contact.findUnique({ where: { id: hypothesis.canonicalContactId } });
    if (!contact) {
      throw new NotFoundException("Canonical contact not found");
    }

    const thread = await prisma.thread.findFirst({
      where: {
        campaignId: campaign.id,
        contactId: contact.id
      },
      orderBy: [{ createdAt: "desc" }]
    });

    if (!thread) {
      throw new BadRequestException("missing_thread_context_for_handoff");
    }

    const handoff = await prisma.handoff.create({
      data: {
        clientId: campaign.clientId ?? contact.clientId,
        campaignId: campaign.id,
        accountId: contact.accountId,
        contactId: contact.id,
        threadId: thread.id,
        handoffType: campaign.handoffType,
        status: "PROPOSED",
        qualificationStatus: "QUALIFIED",
        notes: "step41_research_sendable_handoff",
        updatedBy: context.principalId ?? context.operatorUserId ?? "system"
      }
    });

    await prisma.contactHypothesis.update({
      where: { id: hypothesis.id },
      data: {
        handoffStatus: "CREATED",
        handoffAttemptedAt: new Date(),
        handoffBlockedReason: null
      } as any
    });

    return {
      handoffId: handoff.id,
      status: handoff.status,
      qualificationStatus: handoff.qualificationStatus,
      campaignId: handoff.campaignId,
      contactId: handoff.contactId,
      accountId: handoff.accountId,
      threadId: handoff.threadId
    };
  }
}

