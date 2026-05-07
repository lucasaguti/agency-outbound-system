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

  private asString(value: unknown): string | undefined {
    return typeof value === "string" && value.trim().length > 0 ? value : undefined;
  }

  private asNullableString(value: unknown): string | null {
    return typeof value === "string" && value.trim().length > 0 ? value : null;
  }

  private asDate(value: unknown): Date | undefined {
    return value instanceof Date ? value : undefined;
  }

  private asEnrollmentStatus(value: unknown): EnrollmentStatus | undefined {
    return Object.values(EnrollmentStatus).includes(value as EnrollmentStatus)
      ? (value as EnrollmentStatus)
      : undefined;
  }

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
        startedAt: this.asDate(backgroundJob.startedAt) ?? new Date(),
        attempts: { increment: 1 }
      }
    });

    const backgroundCampaignId = this.asString(backgroundJob.campaignId);
    if (!backgroundCampaignId) throw new BadRequestException("background_job_campaign_missing");

    const jobs = await this.prisma.client.dispatchJob.findMany({
      where: {
        campaignId: backgroundCampaignId,
        backgroundJobId,
        status: DispatchJobStatus.READY_TO_SEND
      },
      orderBy: { createdAt: "asc" },
      select: { id: true }
    });

    const outputs: DispatchResult[] = [];
    for (const job of jobs) {
      const jobId = this.asString(job.id);
      if (!jobId) continue;
      outputs.push(await this.sendDispatchJob(jobId));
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
    const resolvedDispatchJobId = this.asString(dispatchJob.id);
    const resolvedCampaignId = this.asString(dispatchJob.campaignId);
    if (!resolvedDispatchJobId || !resolvedCampaignId) {
      throw new BadRequestException("dispatch_job_identity_invalid");
    }
    if (dispatchJob.status !== DispatchJobStatus.READY_TO_SEND) {
      throw new BadRequestException("dispatch_job_not_ready_to_send");
    }
    if (dispatchJob.campaign.status !== CampaignStatus.ACTIVE) {
      throw new BadRequestException("campaign_not_active");
    }

    const candidate = dispatchJob.enrollment?.outboundCandidate;
    const toEmail = this.asString(candidate?.email);
    if (!toEmail) {
      return this.failSend(resolvedDispatchJobId, "candidate_email_missing");
    }

    const identity = dispatchJob.sendingIdentity;
    if (!identity || identity.status !== SendingIdentityStatus.ACTIVE) {
      return this.failSend(resolvedDispatchJobId, "sending_identity_not_active");
    }
    if (!identity.spfStatus || !identity.dkimStatus) {
      return this.failSend(resolvedDispatchJobId, "sending_identity_not_verified");
    }

    const sendgridKey = this.env.SENDGRID_API_KEY?.trim();
    if (!sendgridKey || !sendgridKey.startsWith("SG.")) {
      return this.failSend(resolvedDispatchJobId, "sendgrid_not_configured_or_invalid");
    }

    const artifactSubject = this.asString(dispatchJob.messageArtifact?.subject);
    const artifactBodyText = this.asString(dispatchJob.messageArtifact?.bodyText);
    if (!artifactSubject || !artifactBodyText) {
      return this.failSend(resolvedDispatchJobId, "message_artifact_incomplete");
    }

    const fromEmail = this.asString(identity.fromEmail);
    if (!fromEmail) {
      return this.failSend(resolvedDispatchJobId, "sending_identity_from_email_missing");
    }

    await this.prisma.client.dispatchJob.update({
      where: { id: resolvedDispatchJobId },
      data: {
        status: DispatchJobStatus.DISPATCHING
      }
    });

    const attempt = await this.prisma.client.sendGridDispatchAttempt.create({
      data: {
        campaignId: resolvedCampaignId,
        dispatchJobId: resolvedDispatchJobId,
        backgroundJobId: this.asNullableString(dispatchJob.backgroundJobId),
        sendingIdentityId: this.asNullableString(dispatchJob.sendingIdentityId),
        messageArtifactId: this.asNullableString(dispatchJob.messageArtifactId),
        status: DispatchJobStatus.DISPATCHING,
        requestJson: {
          toDomain: toEmail.split("@")[1] ?? null,
          fromDomain: fromEmail.split("@")[1] ?? null,
          subjectLength: artifactSubject.length
        } as Prisma.InputJsonValue
      }
    });

    const provider = await this.sendGridService.sendOutboundEmail({
      fromEmail,
      fromName: this.asString(identity.fromName),
      toEmail,
      subject: artifactSubject,
      textBody: artifactBodyText,
      customArgs: {
        dispatchJobId: resolvedDispatchJobId,
        campaignId: resolvedCampaignId,
        enrollmentId: this.asString(dispatchJob.enrollmentId) ?? ""
      }
    });

    if (!provider.accepted) {
      return this.failSend(resolvedDispatchJobId, provider.reasonCode ?? "sendgrid_send_failed", this.asString(attempt.id), {
        statusCode: provider.statusCode,
        details: provider.details ?? null
      });
    }

    const now = new Date();
    const currentEnrollmentStatus = this.asEnrollmentStatus(dispatchJob.enrollment?.status);
    const statusNext: EnrollmentStatus =
      currentEnrollmentStatus === EnrollmentStatus.ENROLLED ? EnrollmentStatus.DISPATCHED : currentEnrollmentStatus ?? EnrollmentStatus.DISPATCHED;
    const attemptId = this.asString(attempt.id);
    if (!attemptId) {
      throw new BadRequestException("sendgrid_attempt_id_missing");
    }

    await this.prisma.client.$transaction(async (tx) => {
      await tx.sendGridDispatchAttempt.update({
        where: { id: attemptId },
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
        where: { id: resolvedDispatchJobId },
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
        where: { id: this.asString(dispatchJob.enrollmentId) ?? "" },
        data: {
          status: statusNext,
          lastDispatchedAt: now,
          nextEligibleAt: now
        }
      });

      await tx.dispatchEvent.create({
        data: {
          campaignId: resolvedCampaignId,
          dispatchJobId: resolvedDispatchJobId,
          backgroundJobId: this.asNullableString(dispatchJob.backgroundJobId),
          enrollmentId: this.asNullableString(dispatchJob.enrollmentId),
          outboundCandidateId: this.asNullableString(dispatchJob.outboundCandidateId),
          eventType: "SENT",
          detailsJson: {
            sendGridDispatchAttemptId: attempt.id,
            providerMessageId: provider.providerMessageId ?? null,
            statusCode: provider.statusCode
          } as Prisma.InputJsonValue
        }
      });

      await tx.campaignRuntimeSummary.upsert({
        where: { campaignId: resolvedCampaignId },
        create: {
          campaignId: resolvedCampaignId,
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

    await this.runtimeSummaryService.refresh(resolvedCampaignId);

    return {
      dispatchJobId: resolvedDispatchJobId,
      attemptId,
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
    const dispatchCampaignId = this.asString(dispatchJob.campaignId);
    if (!dispatchCampaignId) {
      throw new BadRequestException("dispatch_job_campaign_id_missing");
    }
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
          campaignId: dispatchCampaignId,
          dispatchJobId,
          backgroundJobId: this.asNullableString(dispatchJob.backgroundJobId),
          enrollmentId: this.asNullableString(dispatchJob.enrollmentId),
          outboundCandidateId: this.asNullableString(dispatchJob.outboundCandidateId),
          eventType: "SEND_FAILED",
          detailsJson: {
            reason,
            attemptId: attemptId ?? null
          } as Prisma.InputJsonValue
        }
      });

      await tx.campaignRuntimeSummary.upsert({
        where: { campaignId: dispatchCampaignId },
        create: {
          campaignId: dispatchCampaignId,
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

    await this.runtimeSummaryService.refresh(dispatchCampaignId);

    throw new BadRequestException(reason);
  }
}

