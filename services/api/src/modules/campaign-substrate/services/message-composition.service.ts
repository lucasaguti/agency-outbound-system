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
        startedAt: backgroundJob.startedAt ?? new Date(),
        attempts: { increment: 1 }
      }
    });

    const jobs = await this.prisma.client.dispatchJob.findMany({
      where: {
        campaignId: backgroundJob.campaignId,
        backgroundJobId,
        status: { in: [DispatchJobStatus.QUEUED, DispatchJobStatus.COMPOSING] }
      },
      orderBy: { createdAt: "asc" },
      select: { id: true }
    });

    const outputs: ComposeResult[] = [];
    for (const job of jobs) {
      outputs.push(await this.composeForDispatchJob(job.id));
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
    if (!["QUEUED", "COMPOSING"].includes(String(dispatchJob.status))) {
      throw new BadRequestException("dispatch_job_not_composable");
    }
    if (!["LAUNCHED", "ACTIVE"].includes(String(dispatchJob.campaign.status))) {
      throw new BadRequestException("campaign_not_launch_or_active");
    }

    const templateAssignment = dispatchJob.campaign.templateAssignments.find(
      (entry) => !dispatchJob.sequenceStepId || entry.sequenceStepId === dispatchJob.sequenceStepId
    );
    const fallbackAssignment = dispatchJob.campaign.templateAssignments[0];
    const chosenTemplate = (templateAssignment ?? fallbackAssignment)?.template;

    if (!chosenTemplate) {
      return this.failComposition(dispatchJob.id, "template_assignment_missing");
    }
    if (chosenTemplate.status !== TemplateStatus.APPROVED) {
      return this.failComposition(dispatchJob.id, "template_not_approved");
    }

    const candidate = dispatchJob.enrollment?.outboundCandidate;
    if (!candidate) {
      return this.failComposition(dispatchJob.id, "outbound_candidate_missing");
    }

    const firstName = (candidate.firstName ?? "there").trim() || "there";
    const accountName = (candidate.accountName ?? "your team").trim() || "your team";
    const roleTitle = (candidate.title ?? "").trim();
    const playbookName = dispatchJob.campaign.playbook?.name ?? "our playbook";
    const offerHeadline = dispatchJob.campaign.offerProfile?.offerName ?? "a practical next step";
    const stepNumber =
      dispatchJob.sequenceStep?.stepNumber ??
      dispatchJob.campaign.sequence?.steps.find((step) => step.id === dispatchJob.sequenceStepId)?.stepNumber ??
      1;

    await this.prisma.client.dispatchJob.update({
      where: { id: dispatchJob.id },
      data: {
        status: DispatchJobStatus.COMPOSING,
        compositionStatus: CompositionStatus.COMPOSING
      }
    });

    const subject = this.renderTemplate(chosenTemplate.subjectFramework ?? "Quick idea for {{accountName}}", {
      firstName,
      accountName,
      roleTitle,
      playbookName,
      offerHeadline,
      stepNumber
    });
    const bodyText = this.renderTemplate(chosenTemplate.bodyFramework, {
      firstName,
      accountName,
      roleTitle,
      playbookName,
      offerHeadline,
      stepNumber
    });
    const bodyHtml = `<p>${bodyText.replace(/\n/g, "</p><p>")}</p>`;

    const artifact = await this.prisma.client.messageArtifact.upsert({
      where: { dispatchJobId: dispatchJob.id },
      create: {
        campaignId: dispatchJob.campaignId,
        dispatchJobId: dispatchJob.id,
        status: CompositionStatus.READY,
        providerModel: this.llmModelUsed,
        subject,
        bodyText,
        bodyHtml,
        composedAt: new Date(),
        promptJson: {
          mode: "template_first_deterministic",
          templateId: chosenTemplate.id,
          sequenceStepId: dispatchJob.sequenceStepId,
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
          sequenceStepId: dispatchJob.sequenceStepId,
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
      where: { id: dispatchJob.id },
      data: {
        status: DispatchJobStatus.READY_TO_SEND,
        compositionStatus: CompositionStatus.READY,
        messageArtifactId: artifact.id,
        metadataJson: {
          llmModelUsed: this.llmModelUsed,
          providerMode: "deterministic_template_fallback"
        } as Prisma.InputJsonValue
      }
    });

    await this.prisma.client.dispatchEvent.create({
      data: {
        campaignId: dispatchJob.campaignId,
        dispatchJobId: dispatchJob.id,
        enrollmentId: dispatchJob.enrollmentId,
        outboundCandidateId: dispatchJob.outboundCandidateId,
        eventType: "MESSAGE_COMPOSED",
        detailsJson: {
          messageArtifactId: artifact.id,
          llmModelUsed: this.llmModelUsed,
          strategy: "template_first_deterministic"
        } as Prisma.InputJsonValue
      }
    });

    await this.runtimeSummaryService.refresh(dispatchJob.campaignId);

    return {
      dispatchJobId: dispatchJob.id,
      messageArtifactId: artifact.id,
      subject,
      bodyText,
      bodyHtml,
      llmModelUsed: this.llmModelUsed
    };
  }

  private async failComposition(dispatchJobId: string, reason: string): Promise<never> {
    const artifact = await this.prisma.client.messageArtifact.upsert({
      where: { dispatchJobId },
      create: {
        campaignId: (await this.prisma.client.dispatchJob.findUniqueOrThrow({ where: { id: dispatchJobId } })).campaignId,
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
        messageArtifactId: artifact.id,
        failedAt: new Date(),
        failureReason: reason
      }
    });

    await this.prisma.client.dispatchEvent.create({
      data: {
        campaignId: job.campaignId,
        dispatchJobId,
        enrollmentId: job.enrollmentId,
        outboundCandidateId: job.outboundCandidateId,
        eventType: "MESSAGE_COMPOSITION_FAILED",
        detailsJson: { reason } as Prisma.InputJsonValue
      }
    });

    await this.runtimeSummaryService.refresh(job.campaignId);

    throw new BadRequestException(reason);
  }

  private renderTemplate(template: string, input: Record<string, string | number>): string {
    return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => String(input[key] ?? ""));
  }
}

