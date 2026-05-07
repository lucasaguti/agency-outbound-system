import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import {
  BackgroundJobStatus,
  BackgroundJobType,
  CampaignStatus,
  CompositionStatus,
  DispatchJobStatus,
  Prisma,
  TemplateStatus
} from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import { CampaignRuntimeSummaryService } from "./campaign-runtime-summary.service";

type ComposeResult = {
  dispatchJobId: string;
  messageArtifactId: string;
  subject: string;
  bodyText: string;
  bodyHtml: string;
  llmModelUsed: string;
};

@Injectable()
export class MessageCompositionService {
  private readonly llmModelUsed = "gpt-5.2";

  private asString(value: unknown): string | undefined {
    return typeof value === "string" && value.trim().length > 0 ? value : undefined;
  }

  private asNullableString(value: unknown): string | null {
    return typeof value === "string" && value.trim().length > 0 ? value : null;
  }

  private asDate(value: unknown): Date | undefined {
    return value instanceof Date ? value : undefined;
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly runtimeSummaryService: CampaignRuntimeSummaryService
  ) {}

  async handleMessageCompositionJob(backgroundJobId: string): Promise<ComposeResult[]> {
    const backgroundJob = await this.prisma.client.backgroundJob.findUnique({ where: { id: backgroundJobId } });
    if (!backgroundJob) throw new NotFoundException("background_job_not_found");
    if (backgroundJob.jobType !== BackgroundJobType.MESSAGE_COMPOSITION) {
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
    if (!backgroundCampaignId) {
      throw new BadRequestException("background_job_campaign_missing");
    }

    const jobs = await this.prisma.client.dispatchJob.findMany({
      where: {
        campaignId: backgroundCampaignId,
        backgroundJobId,
        status: { in: [DispatchJobStatus.QUEUED, DispatchJobStatus.COMPOSING] }
      },
      orderBy: { createdAt: "asc" },
      select: { id: true }
    });

    const outputs: ComposeResult[] = [];
    for (const job of jobs) {
      const jobId = this.asString(job.id);
      if (!jobId) continue;
      outputs.push(await this.composeForDispatchJob(jobId));
    }

    await this.prisma.client.backgroundJob.update({
      where: { id: backgroundJobId },
      data: {
        status: BackgroundJobStatus.SUCCEEDED,
        completedAt: new Date(),
        resultJson: {
          processedCount: outputs.length,
          dispatchJobIds: outputs.map((entry) => entry.dispatchJobId)
        } as Prisma.InputJsonValue
      }
    });

    return outputs;
  }

  async composeForDispatchJob(dispatchJobId: string): Promise<ComposeResult> {
    const dispatchJob = await this.prisma.client.dispatchJob.findUnique({
      where: { id: dispatchJobId },
      include: {
        campaign: {
          include: {
            playbook: true,
            offerProfile: true,
            templateAssignments: { include: { template: true }, orderBy: { orderIndex: "asc" } },
            sequence: { include: { steps: { orderBy: { stepNumber: "asc" } } } }
          }
        },
        enrollment: { include: { outboundCandidate: true } },
        sequenceStep: true,
        messageArtifact: true
      }
    });

    if (!dispatchJob) throw new NotFoundException("dispatch_job_not_found");
    const resolvedDispatchJobId = this.asString(dispatchJob.id);
    const resolvedCampaignId = this.asString(dispatchJob.campaignId);
    if (!resolvedDispatchJobId || !resolvedCampaignId) {
      throw new BadRequestException("dispatch_job_identity_invalid");
    }

    if (!["QUEUED", "COMPOSING"].includes(String(dispatchJob.status))) {
      throw new BadRequestException("dispatch_job_not_composable");
    }
    if (!["LAUNCHED", "ACTIVE"].includes(String(dispatchJob.campaign.status))) {
      throw new BadRequestException("campaign_not_launch_or_active");
    }

    const templateAssignment = dispatchJob.campaign.templateAssignments.find(
      (entry) => !this.asString(dispatchJob.sequenceStepId) || entry.sequenceStepId === this.asString(dispatchJob.sequenceStepId)
    );
    const fallbackAssignment = dispatchJob.campaign.templateAssignments[0];
    const chosenTemplate = (templateAssignment ?? fallbackAssignment)?.template;

    if (!chosenTemplate) {
      return this.failComposition(resolvedDispatchJobId, "template_assignment_missing");
    }
    if (chosenTemplate.status !== TemplateStatus.APPROVED) {
      return this.failComposition(resolvedDispatchJobId, "template_not_approved");
    }

    const candidate = dispatchJob.enrollment?.outboundCandidate;
    if (!candidate) {
      return this.failComposition(resolvedDispatchJobId, "outbound_candidate_missing");
    }

    const firstName = (this.asString(candidate.firstName) ?? "there").trim() || "there";
    const accountName = (this.asString(candidate.accountName) ?? "your team").trim() || "your team";
    const roleTitle = (this.asString(candidate.title) ?? "").trim();
    const playbookName = this.asString(dispatchJob.campaign.playbook?.name) ?? "our playbook";
    const offerHeadline = this.asString(dispatchJob.campaign.offerProfile?.offerName) ?? "a practical next step";
    const stepNumberRaw =
      dispatchJob.sequenceStep?.stepNumber ??
      dispatchJob.campaign.sequence?.steps.find((step) => step.id === this.asString(dispatchJob.sequenceStepId))?.stepNumber ??
      1;
    const stepNumber = typeof stepNumberRaw === "number" && Number.isFinite(stepNumberRaw) ? stepNumberRaw : 1;

    await this.prisma.client.dispatchJob.update({
      where: { id: resolvedDispatchJobId },
      data: {
        status: DispatchJobStatus.COMPOSING,
        compositionStatus: CompositionStatus.COMPOSING
      }
    });

    const subject = this.renderTemplate(this.asString(chosenTemplate.subjectFramework) ?? "Quick idea for {{accountName}}", {
      firstName,
      accountName,
      roleTitle,
      playbookName,
      offerHeadline,
      stepNumber
    });
    const bodyText = this.renderTemplate(this.asString(chosenTemplate.bodyFramework) ?? "", {
      firstName,
      accountName,
      roleTitle,
      playbookName,
      offerHeadline,
      stepNumber
    });
    const bodyHtml = `<p>${bodyText.replace(/\n/g, "</p><p>")}</p>`;

    const artifact = await this.prisma.client.messageArtifact.upsert({
      where: { dispatchJobId: resolvedDispatchJobId },
      create: {
        campaignId: resolvedCampaignId,
        dispatchJobId: resolvedDispatchJobId,
        status: CompositionStatus.READY,
        providerModel: this.llmModelUsed,
        subject,
        bodyText,
        bodyHtml,
        composedAt: new Date(),
        promptJson: {
          mode: "template_first_deterministic",
          templateId: chosenTemplate.id,
          sequenceStepId: this.asNullableString(dispatchJob.sequenceStepId),
          llmModelUsed: this.llmModelUsed
        } as Prisma.InputJsonValue,
        outputJson: {
          subject,
          bodyText,
          bodyHtml,
          llmModelUsed: this.llmModelUsed
        } as Prisma.InputJsonValue
      },
      update: {
        status: CompositionStatus.READY,
        providerModel: this.llmModelUsed,
        subject,
        bodyText,
        bodyHtml,
        composedAt: new Date(),
        failedAt: null,
        failureReason: null,
        promptJson: {
          mode: "template_first_deterministic",
          templateId: chosenTemplate.id,
          sequenceStepId: this.asNullableString(dispatchJob.sequenceStepId),
          llmModelUsed: this.llmModelUsed
        } as Prisma.InputJsonValue,
        outputJson: {
          subject,
          bodyText,
          bodyHtml,
          llmModelUsed: this.llmModelUsed
        } as Prisma.InputJsonValue
      }
    });

    await this.prisma.client.dispatchJob.update({
      where: { id: resolvedDispatchJobId },
      data: {
        status: DispatchJobStatus.READY_TO_SEND,
        compositionStatus: CompositionStatus.READY,
        messageArtifactId: this.asNullableString(artifact.id),
        metadataJson: {
          llmModelUsed: this.llmModelUsed,
          providerMode: "deterministic_template_fallback"
        } as Prisma.InputJsonValue
      }
    });

    await this.prisma.client.dispatchEvent.create({
      data: {
        campaignId: resolvedCampaignId,
        dispatchJobId: resolvedDispatchJobId,
        enrollmentId: this.asNullableString(dispatchJob.enrollmentId),
        outboundCandidateId: this.asNullableString(dispatchJob.outboundCandidateId),
        eventType: "MESSAGE_COMPOSED",
        detailsJson: {
          messageArtifactId: artifact.id,
          llmModelUsed: this.llmModelUsed,
          strategy: "template_first_deterministic"
        } as Prisma.InputJsonValue
      }
    });

    await this.runtimeSummaryService.refresh(resolvedCampaignId);

    const resolvedArtifactId = this.asString(artifact.id);
    if (!resolvedArtifactId) {
      throw new BadRequestException("message_artifact_id_missing");
    }

    return {
      dispatchJobId: resolvedDispatchJobId,
      messageArtifactId: resolvedArtifactId,
      subject,
      bodyText,
      bodyHtml,
      llmModelUsed: this.llmModelUsed
    };
  }

  private async failComposition(dispatchJobId: string, reason: string): Promise<never> {
    const dispatchJob = await this.prisma.client.dispatchJob.findUniqueOrThrow({ where: { id: dispatchJobId } });
    const resolvedCampaignId = this.asString(dispatchJob.campaignId);
    if (!resolvedCampaignId) {
      throw new BadRequestException("dispatch_job_campaign_id_missing");
    }

    const artifact = await this.prisma.client.messageArtifact.upsert({
      where: { dispatchJobId },
      create: {
        campaignId: resolvedCampaignId,
        dispatchJobId,
        status: CompositionStatus.FAILED,
        providerModel: this.llmModelUsed,
        failedAt: new Date(),
        failureReason: reason
      },
      update: {
        status: CompositionStatus.FAILED,
        failedAt: new Date(),
        failureReason: reason
      }
    });

    const job = await this.prisma.client.dispatchJob.update({
      where: { id: dispatchJobId },
      data: {
        status: DispatchJobStatus.FAILED,
        compositionStatus: CompositionStatus.FAILED,
        messageArtifactId: this.asNullableString(artifact.id),
        failedAt: new Date(),
        failureReason: reason
      }
    });

    await this.prisma.client.dispatchEvent.create({
      data: {
        campaignId: resolvedCampaignId,
        dispatchJobId,
        enrollmentId: this.asNullableString(job.enrollmentId),
        outboundCandidateId: this.asNullableString(job.outboundCandidateId),
        eventType: "MESSAGE_COMPOSITION_FAILED",
        detailsJson: { reason } as Prisma.InputJsonValue
      }
    });

    await this.runtimeSummaryService.refresh(resolvedCampaignId);

    throw new BadRequestException(reason);
  }

  private renderTemplate(template: string, input: Record<string, string | number>): string {
    return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => String(input[key] ?? ""));
  }
}

