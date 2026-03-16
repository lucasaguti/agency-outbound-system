import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import {
  CampaignStatus,
  SendingIdentityStatus,
  SequenceEnrollmentStatus,
  prisma
} from "@repo/db";
import {
  JOB_NAMES,
  computeNextSendAt,
  normalizeAllowedSendDays,
  parseStepDefinitions,
  type ProcessSequenceStepJobData,
  resolveLocalWindow
} from "@repo/contracts";
import { sendSequenceStepQueue } from "../../common/queues/sequence-step.queue";
import { BaseWriteDto } from "../../common/dto";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { DedupeService } from "../dedupe/dedupe.service";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { EnrollSequenceContactDto } from "./dto/enroll-sequence-contact.dto";

@Injectable()
export class SequenceEnrollmentsService {
  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly dedupeService: DedupeService
  ) {}

  async getPlaceholder() {
    return {
      module: "sequence-enrollments",
      status: "ok"
    };
  }

  async enrollContact(dto: EnrollSequenceContactDto, context: TenantRequestContext) {
    const campaign = await prisma.campaign.findUnique({
      where: { id: dto.campaignId },
      include: { clientProfile: true, sequencePreset: true }
    });

    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }

    if (campaign.status !== CampaignStatus.ACTIVE) {
      throw new BadRequestException("Campaign must be active for enrollment");
    }

    const contact = await prisma.contact.findUnique({ where: { id: dto.contactId } });
    if (!contact) {
      throw new NotFoundException("Contact not found");
    }
    if (contact.clientId !== campaign.clientId) {
      throw new BadRequestException("Contact must belong to campaign client");
    }

    const sendingIdentity = await prisma.sendingIdentity.findUnique({ where: { id: dto.sendingIdentityId } });
    if (!sendingIdentity) {
      throw new NotFoundException("Sending identity not found");
    }
    if (sendingIdentity.clientId !== campaign.clientId) {
      throw new BadRequestException("Sending identity must belong to campaign client");
    }
    if (sendingIdentity.status !== SendingIdentityStatus.ACTIVE) {
      throw new BadRequestException("Sending identity must be active");
    }

    const eligibility = await this.dedupeService.checkSendEligibility(dto.contactId, dto.campaignId);
    if (!eligibility.eligible) {
      return {
        enrolled: false,
        blocked: true,
        reasons: eligibility.reasons
      };
    }

    const stepDefinitions = parseStepDefinitions(campaign.sequencePreset.stepDefinitions);
    const maxSteps = Math.max(1, stepDefinitions.length || campaign.sequencePreset.stepCount || 1);

    const allowedSendDays = normalizeAllowedSendDays(dto.allowedSendDays ?? campaign.clientProfile.allowedSendDays);
    const window = resolveLocalWindow(
      dto.sendWindowLocalStart ?? campaign.clientProfile.allowedSendWindowStartLocal,
      dto.sendWindowLocalEnd ?? campaign.clientProfile.allowedSendWindowEndLocal
    );
    const recipientTimezone = dto.recipientTimezone ?? contact.timezone ?? "UTC";

    const nextSendAt = computeNextSendAt({
      from: new Date(),
      recipientTimezone,
      allowedSendDays,
      sendWindowStartLocal: window.start,
      sendWindowEndLocal: window.end
    });

    const enrollment = await prisma.sequenceEnrollment.create({
      data: {
        campaignId: campaign.id,
        contactId: contact.id,
        sendingIdentityId: sendingIdentity.id,
        status: SequenceEnrollmentStatus.QUEUED,
        currentStepNumber: 0,
        maxSteps,
        nextSendAt,
        allowedSendDays,
        sendWindowLocalStart: window.start,
        sendWindowLocalEnd: window.end,
        recipientTimezone,
        freezeWindowBlockFlag: false
      }
    });

    await this.writeSequenceEvent(enrollment.id, "sequence_enrolled", context, {
      campaignId: campaign.id,
      contactId: contact.id,
      maxSteps,
      nextSendAt: nextSendAt.toISOString()
    });

    await this.enqueueProcessStepJob(enrollment.id, "operator");
    await this.writeSequenceEvent(enrollment.id, "step_queued", context, {
      stepNumber: 1,
      reason: "enrollment_created"
    });

    return {
      enrolled: true,
      enrollmentId: enrollment.id,
      status: enrollment.status,
      nextSendAt: enrollment.nextSendAt
    };
  }

  async enqueueDueWork(context: TenantRequestContext, reason = "manual_enqueue") {
    const job = await sendSequenceStepQueue.add(
      JOB_NAMES.ENQUEUE_DUE_SEQUENCE_STEPS,
      {
        requestedAt: new Date().toISOString(),
        source: "operator",
        reason,
        context
      },
      {
        removeOnComplete: true,
        removeOnFail: 50,
        attempts: 1
      }
    );

    return {
      queued: true,
      jobId: job.id,
      reason
    };
  }

  async writePlaceholder(dto: BaseWriteDto, context: TenantRequestContext) {
    const payload = dto.payload ?? {};
    const contactId = typeof payload.contactId === "string" ? payload.contactId : undefined;
    const campaignId = typeof payload.campaignId === "string" ? payload.campaignId : undefined;

    if (contactId && campaignId && ["enroll", "enqueue", "send"].includes(dto.action.toLowerCase())) {
      const eligibility = await this.dedupeService.checkSendEligibility(contactId, campaignId);
      if (!eligibility.eligible) {
        return {
          module: "sequence-enrollments",
          action: dto.action,
          blocked: true,
          reasons: eligibility.reasons
        };
      }
    }

    const event = await this.eventLedgerService.writeNormalizedEvent({
      entityType: "sequence-enrollments",
      entityId: context.tenantId ?? "system",
      eventType: moduleScope("sequence-enrollments", dto.action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });

    return {
      module: "sequence-enrollments",
      action: dto.action,
      eventId: event.id
    };
  }

  private async enqueueProcessStepJob(enrollmentId: string, source: ProcessSequenceStepJobData["source"]) {
    const payload: ProcessSequenceStepJobData = {
      enrollmentId,
      enqueuedAt: new Date().toISOString(),
      source
    };

    await sendSequenceStepQueue.add(JOB_NAMES.PROCESS_SEQUENCE_STEP, payload, {
      removeOnComplete: true,
      removeOnFail: 50,
      attempts: 1
    });
  }

  private async writeSequenceEvent(
    entityId: string,
    action: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "sequence_enrollment",
      entityId,
      eventType: moduleScope("sequence-enrollments", action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });
  }
}
