import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import {
  BackgroundJobStatus,
  BackgroundJobType,
  CampaignStatus,
  DispatchJobStatus,
  EnrollmentStatus,
  SendingIdentityStatus,
  Prisma
} from "@repo/db";
import { loadAppEnv } from "@repo/config";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { SendGridService } from "../../../transitional-compatibility/v1-modules/integrations/sendgrid/sendgrid.service";
import { CampaignRuntimeSummaryService } from "./campaign-runtime-summary.service";

type DispatchResult = {
  dispatchJobId: string;
  attemptId: string;
  providerMessageId?: string;
  status: "SENT";
};

@Injectable()
export class SendGridDispatchService {
  private readonly env = loadAppEnv();

  constructor(
    private readonly prisma: PrismaService,
    private readonly sendGridService: SendGridService,
    private readonly runtimeSummaryService: CampaignRuntimeSummaryService
  ) {}

  async handleSendGridDispatchJob(backgroundJobId: string): Promise<DispatchResult[]> {
    const backgroundJob = await this.prisma.client.backgroundJob.findUnique({ where: { id: backgroundJobId } });
    if (!backgroundJob) throw new NotFoundException("background_job_not_found");
    if (backgroundJob.jobType !== BackgroundJobType.SENDGRID_DISPATCH) {
      throw new BadRequestException("background_job_type_invalid");
    }

    await this.prisma.client.backgroundJob.update({
      where: { id: backgroundJobId },
      data: {
        status: BackgroundJobStatus.RUNNING,
        startedAt: backgroundJob.startedAt ?? new Date(),
        attempts: { increment: 1 }
      }
    });

    const jobs = await this.prisma.client.dispatchJob.findMany({
      where: {
        campaignId: backgroundJob.campaignId,
        backgroundJobId,
        status: DispatchJobStatus.READY_TO_SEND
      },
      orderBy: { createdAt: "asc" },
      select: { id: true }
    });

    const outputs: DispatchResult[] = [];
    for (const job of jobs) {
      outputs.push(await this.sendDispatchJob(job.id));
    }

    await this.prisma.client.backgroundJob.update({
      where: { id: backgroundJobId },
      data: {
        status: BackgroundJobStatus.SUCCEEDED,
        completedAt: new Date(),
        resultJson: {
          processedCount: outputs.length,
          dispatchedJobIds: outputs.map((entry) => entry.dispatchJobId)
        } as Prisma.InputJsonValue
      }
    });

    return outputs;
  }

  async sendDispatchJob(dispatchJobId: string): Promise<DispatchResult> {
    const dispatchJob = await this.prisma.client.dispatchJob.findUnique({
      where: { id: dispatchJobId },
      include: {
        campaign: true,
        enrollment: { include: { outboundCandidate: true } },
        sendingIdentity: true,
        messageArtifact: true
      }
    });
    if (!dispatchJob) throw new NotFoundException("dispatch_job_not_found");
    if (dispatchJob.status !== DispatchJobStatus.READY_TO_SEND) {
      throw new BadRequestException("dispatch_job_not_ready_to_send");
    }
    if (dispatchJob.campaign.status !== CampaignStatus.ACTIVE) {
      throw new BadRequestException("campaign_not_active");
    }

    const candidate = dispatchJob.enrollment?.outboundCandidate;
    const toEmail = candidate?.email?.trim();
    if (!toEmail) {
      return this.failSend(dispatchJob.id, "candidate_email_missing");
    }

    const identity = dispatchJob.sendingIdentity;
    if (!identity || identity.status !== SendingIdentityStatus.ACTIVE) {
      return this.failSend(dispatchJob.id, "sending_identity_not_active");
    }
    if (!identity.spfStatus || !identity.dkimStatus) {
      return this.failSend(dispatchJob.id, "sending_identity_not_verified");
    }

    const sendgridKey = this.env.SENDGRID_API_KEY?.trim();
    if (!sendgridKey || !sendgridKey.startsWith("SG.")) {
      return this.failSend(dispatchJob.id, "sendgrid_not_configured_or_invalid");
    }

    if (!dispatchJob.messageArtifact?.subject || !dispatchJob.messageArtifact?.bodyText) {
      return this.failSend(dispatchJob.id, "message_artifact_incomplete");
    }

    await this.prisma.client.dispatchJob.update({
      where: { id: dispatchJob.id },
      data: {
        status: DispatchJobStatus.DISPATCHING
      }
    });

    const attempt = await this.prisma.client.sendGridDispatchAttempt.create({
      data: {
        campaignId: dispatchJob.campaignId,
        dispatchJobId: dispatchJob.id,
        backgroundJobId: dispatchJob.backgroundJobId,
        sendingIdentityId: dispatchJob.sendingIdentityId,
        messageArtifactId: dispatchJob.messageArtifactId,
        status: DispatchJobStatus.DISPATCHING,
        requestJson: {
          toDomain: toEmail.split("@")[1] ?? null,
          fromDomain: identity.fromEmail.split("@")[1] ?? null,
          subjectLength: dispatchJob.messageArtifact.subject.length
        } as Prisma.InputJsonValue
      }
    });

    const provider = await this.sendGridService.sendOutboundEmail({
      fromEmail: identity.fromEmail,
      fromName: identity.fromName,
      toEmail,
      subject: dispatchJob.messageArtifact.subject,
      textBody: dispatchJob.messageArtifact.bodyText,
      customArgs: {
        dispatchJobId: dispatchJob.id,
        campaignId: dispatchJob.campaignId,
        enrollmentId: dispatchJob.enrollmentId
      }
    });

    if (!provider.accepted) {
      return this.failSend(dispatchJob.id, provider.reasonCode ?? "sendgrid_send_failed", attempt.id, {
        statusCode: provider.statusCode,
        details: provider.details ?? null
      });
    }

    const now = new Date();
    const statusNext = dispatchJob.enrollment.status === EnrollmentStatus.ENROLLED ? EnrollmentStatus.DISPATCHED : dispatchJob.enrollment.status;

    await this.prisma.client.$transaction(async (tx) => {
      await tx.sendGridDispatchAttempt.update({
        where: { id: attempt.id },
        data: {
          status: DispatchJobStatus.SENT,
          providerMessageId: provider.providerMessageId ?? null,
          providerStatusCode: provider.statusCode,
          responseJson: {
            accepted: true,
            statusCode: provider.statusCode,
            reasonCode: provider.reasonCode ?? null,
            details: provider.details ?? null
          } as Prisma.InputJsonValue,
          sentAt: now
        }
      });

      await tx.dispatchJob.update({
        where: { id: dispatchJob.id },
        data: {
          status: DispatchJobStatus.SENT,
          sentAt: now,
          providerMessageId: provider.providerMessageId ?? null,
          attemptCount: { increment: 1 },
          metadataJson: {
            provider: "sendgrid",
            providerStatusCode: provider.statusCode
          } as Prisma.InputJsonValue
        }
      });

      await tx.campaignEnrollment.update({
        where: { id: dispatchJob.enrollmentId },
        data: {
          status: statusNext,
          lastDispatchedAt: now,
          nextEligibleAt: now
        }
      });

      await tx.dispatchEvent.create({
        data: {
          campaignId: dispatchJob.campaignId,
          dispatchJobId: dispatchJob.id,
          backgroundJobId: dispatchJob.backgroundJobId,
          enrollmentId: dispatchJob.enrollmentId,
          outboundCandidateId: dispatchJob.outboundCandidateId,
          eventType: "SENT",
          detailsJson: {
            sendGridDispatchAttemptId: attempt.id,
            providerMessageId: provider.providerMessageId ?? null,
            statusCode: provider.statusCode
          } as Prisma.InputJsonValue
        }
      });

      await tx.campaignRuntimeSummary.upsert({
        where: { campaignId: dispatchJob.campaignId },
        create: {
          campaignId: dispatchJob.campaignId,
          sentDispatchJobs: 1,
          queuedDispatchJobs: 0,
          failedDispatchJobs: 0,
          lastSentAt: now,
          lastEventAt: now
        },
        update: {
          sentDispatchJobs: { increment: 1 },
          lastSentAt: now,
          lastEventAt: now
        }
      });
    });

    await this.runtimeSummaryService.refresh(dispatchJob.campaignId);

    return {
      dispatchJobId: dispatchJob.id,
      attemptId: attempt.id,
      providerMessageId: provider.providerMessageId,
      status: "SENT"
    };
  }

  private async failSend(
    dispatchJobId: string,
    reason: string,
    attemptId?: string,
    providerResponse?: Record<string, unknown>
  ): Promise<never> {
    const dispatchJob = await this.prisma.client.dispatchJob.findUniqueOrThrow({ where: { id: dispatchJobId } });
    const now = new Date();

    await this.prisma.client.$transaction(async (tx) => {
      if (attemptId) {
        await tx.sendGridDispatchAttempt.update({
          where: { id: attemptId },
          data: {
            status: DispatchJobStatus.FAILED,
            failedAt: now,
            errorSummary: reason,
            responseJson: (providerResponse ?? { reason }) as Prisma.InputJsonValue
          }
        });
      }

      await tx.dispatchJob.update({
        where: { id: dispatchJobId },
        data: {
          status: DispatchJobStatus.FAILED,
          failedAt: now,
          failureReason: reason,
          attemptCount: { increment: 1 }
        }
      });

      await tx.dispatchEvent.create({
        data: {
          campaignId: dispatchJob.campaignId,
          dispatchJobId,
          backgroundJobId: dispatchJob.backgroundJobId,
          enrollmentId: dispatchJob.enrollmentId,
          outboundCandidateId: dispatchJob.outboundCandidateId,
          eventType: "SEND_FAILED",
          detailsJson: {
            reason,
            attemptId: attemptId ?? null
          } as Prisma.InputJsonValue
        }
      });

      await tx.campaignRuntimeSummary.upsert({
        where: { campaignId: dispatchJob.campaignId },
        create: {
          campaignId: dispatchJob.campaignId,
          sentDispatchJobs: 0,
          queuedDispatchJobs: 0,
          failedDispatchJobs: 1,
          lastEventAt: now
        },
        update: {
          failedDispatchJobs: { increment: 1 },
          lastEventAt: now
        }
      });
    });

    await this.runtimeSummaryService.refresh(dispatchJob.campaignId);

    throw new BadRequestException(reason);
  }
}

