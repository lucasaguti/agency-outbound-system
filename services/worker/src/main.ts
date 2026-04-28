import { randomUUID } from "node:crypto";
import { loadAppEnv } from "@repo/config";
import { assertCriticalEnv } from "@repo/config";
import {
  CandidateResearchJobData,
  EnqueueSendingIdentityDnsVerificationJobData,
  ProcessSendingIdentityDnsVerificationJobData,
  JOB_NAMES,
  QUEUE_NAMES,
  computeNextSendAt,
  parseStepDefinitions,
  resolveWaitDaysForStep,
  type ProcessLlmAssistExecutionJobData,
  type ProcessOutboundCompositionJobData,
  type ProcessSequenceStepJobData
} from "@repo/contracts";
import {
  CampaignType,
  ClientStatus,
  CampaignStatus,
  EventSource,
  MessageDirection,
  MessageStatus,
  MessageType,
  Prisma,
  SequenceEnrollmentStatus,
  SendingIdentityDomainType,
  SendingIdentityStatus,
  SuppressionScope,
  ThreadOwnershipType,
  ThreadStatus,
  prisma
} from "@repo/db";
import { Queue, QueueEvents, Worker } from "bullmq";

const env = loadAppEnv();
assertCriticalEnv("worker", env);
const weeklyReportInternalToken = String((env as Record<string, unknown>).WEEKLY_REPORT_INTERNAL_TOKEN ?? "").trim();
const WEEKLY_REPORT_PROCESS_JOB_NAME = "process-weekly-report-generation";
const weeklyReportWorkerConcurrency = Math.max(
  1,
  Number((env as Record<string, unknown>).WEEKLY_REPORT_WORKER_CONCURRENCY ?? 5)
);
const outboundCompositionInternalToken = String((env as Record<string, unknown>).OUTBOUND_COMPOSITION_INTERNAL_TOKEN ?? "").trim();
const sendingIdentityDnsInternalToken = String((env as Record<string, unknown>).SENDING_IDENTITY_DNS_INTERNAL_TOKEN ?? "").trim();
const outboundCompositionQueueEnabled =
  ["1", "true", "yes", "on"].includes((process.env.OUTBOUND_COMPOSITION_QUEUE_ENABLED || "").toLowerCase());

type ComposeSequenceStepJobData = {
  sequenceEnrollmentId: string;
  campaignId: string;
  stepNumber: number;
  enqueuedAt: string;
  correlationId?: string;
  forceRerun?: boolean;
};

type RuntimeTenantScope =
  | {
      campaignType: "AGENCY";
      clientId: string;
    }
  | {
      campaignType: "BUSINESS";
      ownerAccountId: string;
    };

function log(event: string, payload: Record<string, unknown> = {}) {
  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify({
      service: "worker",
      event,
      timestamp: new Date().toISOString(),
      ...payload
    })
  );
}

const connection = {
  url: env.REDIS_URL
};

const sendSequenceStepQueue = new Queue(QUEUE_NAMES.SEND_SEQUENCE_STEP, {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 5_000
    },
    removeOnComplete: 100,
    removeOnFail: 200
  }
});

const ingestionLlmAssistQueue = new Queue<ProcessLlmAssistExecutionJobData>(QUEUE_NAMES.INGESTION_LLM_ASSIST, {
  connection,
  defaultJobOptions: {
    attempts: 1,
    removeOnComplete: 200,
    removeOnFail: 500
  }
});

const candidateResearchQueue = new Queue<CandidateResearchJobData>(QUEUE_NAMES.CANDIDATE_RESEARCH, {
  connection,
  defaultJobOptions: {
    attempts: 2,
    backoff: {
      type: "exponential",
      delay: 5_000
    },
    removeOnComplete: 200,
    removeOnFail: 500
  }
});

const outboundCompositionQueue = new Queue<ComposeSequenceStepJobData>(QUEUE_NAMES.OUTBOUND_COMPOSITION, {
  connection,
  defaultJobOptions: {
    attempts: 2,
    backoff: {
      type: "exponential",
      delay: 3_000
    },
    removeOnComplete: 200,
    removeOnFail: 500
  }
});
const outboundCompositionQueueEvents = new QueueEvents(QUEUE_NAMES.OUTBOUND_COMPOSITION, { connection });

type EnqueueWeeklyReportsJobData = {
  triggeredAt: string;
  correlationId: string;
};

type ProcessWeeklyReportGenerationJobData = {
  clientId: string;
  scope: "CLIENT" | "INTERNAL";
  anchorDate: string;
  timezone?: string;
  generationSource: "scheduler" | "manual" | "replay";
  correlationId: string;
  retryAttempt: number;
  enqueuedAt: string;
};

const weeklyReportQueue = new Queue<EnqueueWeeklyReportsJobData | ProcessWeeklyReportGenerationJobData>(
  QUEUE_NAMES.GENERATE_WEEKLY_REPORT,
  {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 10_000
      },
      removeOnComplete: 200,
      removeOnFail: 500
    }
  }
);

const sendingIdentityDnsVerificationQueue = new Queue<
  EnqueueSendingIdentityDnsVerificationJobData | ProcessSendingIdentityDnsVerificationJobData
>(QUEUE_NAMES.SENDING_IDENTITY_DNS_VERIFICATION, {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 10_000
    },
    removeOnComplete: 200,
    removeOnFail: 500
  }
});

const workers = [
  new Worker(
    QUEUE_NAMES.SEND_SEQUENCE_STEP,
    async (job) => {
      if (job.name === JOB_NAMES.ENQUEUE_DUE_SEQUENCE_STEPS) {
        const correlationId =
          typeof (job.data as { correlationId?: unknown })?.correlationId === "string"
            ? ((job.data as { correlationId: string }).correlationId ?? randomUUID())
            : randomUUID();
        const now = new Date();
        const due = await prisma.sequenceEnrollment.findMany({
          where: {
            status: {
              in: [SequenceEnrollmentStatus.QUEUED, SequenceEnrollmentStatus.ACTIVE]
            },
            nextSendAt: {
              lte: now
            },
            campaign: {
              status: CampaignStatus.ACTIVE
            },
            sendingIdentity: {
              status: SendingIdentityStatus.ACTIVE
            }
          },
          select: {
            id: true,
            currentStepNumber: true
          }
        });

        for (const enrollment of due) {
          const payload: ProcessSequenceStepJobData = {
            enrollmentId: enrollment.id,
            enqueuedAt: new Date().toISOString(),
            source: "scheduler",
            correlationId
          };

          await sendSequenceStepQueue.add(JOB_NAMES.PROCESS_SEQUENCE_STEP, payload);

          await writeEvent(enrollment.id, "step_queued", {
            stepNumber: enrollment.currentStepNumber + 1,
            reason: "scheduler_due"
          }, correlationId);
        }

        return { enqueuedCount: due.length, correlationId };
      }

      if (job.name === JOB_NAMES.PROCESS_SEQUENCE_STEP) {
        const data = job.data as ProcessSequenceStepJobData;
        await processSequenceStep(data.enrollmentId, data.correlationId);
        return { processed: true, correlationId: data.correlationId ?? null };
      }

      log("job_unhandled", {
        queue: QUEUE_NAMES.SEND_SEQUENCE_STEP,
        jobName: job.name,
        jobId: job.id ?? null
      });
      return null;
    },
    { connection }
  ),
  new Worker(
    QUEUE_NAMES.INGESTION_LLM_ASSIST,
    async (job) => {
      if (job.name !== JOB_NAMES.PROCESS_LLM_ASSIST_EXECUTION) {
        log("job_unhandled", {
          queue: QUEUE_NAMES.INGESTION_LLM_ASSIST,
          jobName: job.name,
          jobId: job.id ?? null
        });
        return null;
      }

      const data = job.data as ProcessLlmAssistExecutionJobData;
      await processLlmAssistExecution(data);
      return {
        executionId: data.executionId,
        candidateType: data.candidateType,
        candidateId: data.candidateId
      };
    },
    {
      connection,
      concurrency: env.LLM_EXECUTION_WORKER_CONCURRENCY
    }
  ),
  new Worker(
    QUEUE_NAMES.CANDIDATE_RESEARCH,
    async (job) => {
      if (job.name !== JOB_NAMES.RUN_DISCOVERY_RESEARCH && job.name !== JOB_NAMES.RUN_SEED_GUIDED_RESEARCH) {
        log("job_unhandled", {
          queue: QUEUE_NAMES.CANDIDATE_RESEARCH,
          jobName: job.name,
          jobId: job.id ?? null
        });
        return null;
      }

      const data = job.data as CandidateResearchJobData;
      await processCandidateResearchJob(data);
      return {
        runId: data.runId,
        mode: data.mode,
        correlationId: data.correlationId
      };
    },
    { connection, concurrency: 2 }
  ),
  new Worker(
    QUEUE_NAMES.OUTBOUND_COMPOSITION,
    async (job) => {
      if (job.name !== JOB_NAMES.COMPOSE_SEQUENCE_STEP) {
        log("job_unhandled", {
          queue: QUEUE_NAMES.OUTBOUND_COMPOSITION,
          jobName: job.name,
          jobId: job.id ?? null
        });
        return null;
      }

      const data = job.data as ComposeSequenceStepJobData;
      const composition = await processOutboundCompositionJob({
        sequenceEnrollmentId: data.sequenceEnrollmentId,
        campaignId: data.campaignId,
        stepNumber: data.stepNumber,
        mode: "DETERMINISTIC_TEMPLATE",
        enqueuedAt: data.enqueuedAt,
        correlationId: data.correlationId,
        forceRerun: data.forceRerun
      });

      return {
        runId: composition.run.id,
        renderedArtifactId: composition.artifact.id,
        compositionMode: composition.run.compositionMode,
        reused: composition.reused
      };
    },
    { connection }
  ),
  new Worker(
    QUEUE_NAMES.GENERATE_WEEKLY_REPORT,
    async (job) => {
      if (job.name === JOB_NAMES.ENQUEUE_WEEKLY_REPORTS) {
        const data = job.data as EnqueueWeeklyReportsJobData;
        const correlationId =
          typeof data?.correlationId === "string" && data.correlationId.trim().length > 0
            ? data.correlationId
            : randomUUID();

        const clients = await prisma.client.findMany({
          where: {
            status: ClientStatus.ACTIVE
          },
          select: { id: true },
          orderBy: [{ createdAt: "asc" }]
        });

        for (const client of clients) {
          const payload: ProcessWeeklyReportGenerationJobData = {
            clientId: client.id,
            scope: "CLIENT",
            anchorDate: new Date().toISOString(),
            generationSource: "scheduler",
            correlationId: `${correlationId}:${client.id}`,
            retryAttempt: 0,
            enqueuedAt: new Date().toISOString()
          };

          await weeklyReportQueue.add(WEEKLY_REPORT_PROCESS_JOB_NAME, payload);

          await prisma.eventLedgerEntry.create({
            data: {
              entityType: "weekly_report_runtime",
              entityId: payload.correlationId,
              eventType: "reports.weekly_report.enqueued",
              eventSource: EventSource.SCHEDULED_JOB,
              normalizedPayload: {
                clientId: payload.clientId,
                sourceJob: JOB_NAMES.ENQUEUE_WEEKLY_REPORTS,
                generationSource: payload.generationSource,
                enqueuedAt: payload.enqueuedAt
              } as Prisma.InputJsonValue
            }
          });
        }

        return { enqueuedCount: clients.length, correlationId };
      }

      if (job.name === WEEKLY_REPORT_PROCESS_JOB_NAME) {
        const data = job.data as ProcessWeeklyReportGenerationJobData;
        await processWeeklyReportGeneration(data);
        return {
          clientId: data.clientId,
          correlationId: data.correlationId,
          retryAttempt: data.retryAttempt
        };
      }

      log("job_unhandled", {
        queue: QUEUE_NAMES.GENERATE_WEEKLY_REPORT,
        jobName: job.name,
        jobId: job.id ?? null
      });
      return null;
    },
    {
      connection,
      concurrency: weeklyReportWorkerConcurrency
    }
  ),
  new Worker(
    QUEUE_NAMES.SENDING_IDENTITY_DNS_VERIFICATION,
    async (job) => {
      if (job.name === JOB_NAMES.ENQUEUE_SENDING_IDENTITY_DNS_VERIFICATION) {
        const data = job.data as EnqueueSendingIdentityDnsVerificationJobData;
        const correlationId =
          typeof data?.correlationId === "string" && data.correlationId.trim().length > 0 ? data.correlationId : randomUUID();

        const url = `${env.NEXT_PUBLIC_API_BASE_URL}/sending-identities/internal/dns/enqueue-verification`;
        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-sending-identity-dns-token": sendingIdentityDnsInternalToken
          },
          body: JSON.stringify({
            correlationId
          })
        });

        if (!response.ok) {
          const raw = await response.text().catch(() => "");
          throw new Error(`dns_enqueue_http_${response.status}:${raw.slice(0, 400) || "empty"}`);
        }

        return {
          correlationId,
          acknowledged: true
        };
      }

      if (job.name === JOB_NAMES.PROCESS_SENDING_IDENTITY_DNS_VERIFICATION) {
        const data = job.data as ProcessSendingIdentityDnsVerificationJobData;
        const url = `${env.NEXT_PUBLIC_API_BASE_URL}/sending-identities/internal/dns/verify`;
        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-sending-identity-dns-token": sendingIdentityDnsInternalToken,
            "x-client-request-id": data.correlationId
          },
          body: JSON.stringify({
            identityId: data.identityId,
            idempotencyKey: data.idempotencyKey,
            correlationId: data.correlationId,
            force: Boolean(data.force)
          })
        });

        if (!response.ok) {
          const raw = await response.text().catch(() => "");
          throw new Error(`dns_verify_http_${response.status}:${raw.slice(0, 400) || "empty"}`);
        }

        return {
          identityId: data.identityId,
          correlationId: data.correlationId,
          processed: true
        };
      }

      log("job_unhandled", {
        queue: QUEUE_NAMES.SENDING_IDENTITY_DNS_VERIFICATION,
        jobName: job.name,
        jobId: job.id ?? null
      });
      return null;
    },
    { connection }
  ),
  ...Object.values(QUEUE_NAMES)
    .filter(
      (queueName) =>
        queueName !== QUEUE_NAMES.SEND_SEQUENCE_STEP &&
        queueName !== QUEUE_NAMES.INGESTION_LLM_ASSIST &&
        queueName !== QUEUE_NAMES.CANDIDATE_RESEARCH &&
        queueName !== QUEUE_NAMES.OUTBOUND_COMPOSITION &&
        queueName !== QUEUE_NAMES.GENERATE_WEEKLY_REPORT &&
        queueName !== QUEUE_NAMES.SENDING_IDENTITY_DNS_VERIFICATION
    )
    .map(
      (queueName) =>
        new Worker(
          String(queueName),
          async (job) => {
            log("job_noop", {
              queue: queueName,
              jobName: job.name,
              jobId: job.id ?? null
            });
          },
          { connection }
        )
    )
];

const heartbeatIntervalMs = 60_000;

async function writeRuntimeHeartbeat(eventType: "runtime.online" | "runtime.heartbeat") {
  await prisma.eventLedgerEntry.create({
    data: {
      entityType: "runtime_service",
      entityId: "worker",
      eventType,
      eventSource: EventSource.SCHEDULED_JOB,
      normalizedPayload: {
        service: "worker",
        pid: process.pid,
        uptimeSeconds: Math.round(process.uptime())
      } as Prisma.InputJsonValue
    }
  });
}

const heartbeatTimer = setInterval(() => {
  void writeRuntimeHeartbeat("runtime.heartbeat").catch((error) => {
    log("runtime_heartbeat_failed", {
      error: error instanceof Error ? error.message : String(error)
    });
  });
}, heartbeatIntervalMs);
heartbeatTimer.unref();

for (const worker of workers) {
  worker.on("completed", (job) => {
    log("job_completed", {
      queue: worker.name,
      jobName: job.name,
      jobId: job.id ?? null
    });
  });

  worker.on("failed", (job, error) => {
    log("job_failed", {
      queue: worker.name,
      jobName: job?.name ?? null,
      jobId: job?.id ?? null,
      attemptsMade: job?.attemptsMade ?? null,
      error: error?.message ?? String(error)
    });
  });
}

async function processSequenceStep(enrollmentId: string, correlationId?: string) {
  const enrollment = await prisma.sequenceEnrollment.findUnique({
    where: { id: enrollmentId },
    include: {
      campaign: {
        include: {
          sequencePreset: true
        }
      },
      contact: true,
      sendingIdentity: true
    }
  });

  if (!enrollment) {
    return;
  }

  if (
    enrollment.campaign.status === CampaignStatus.PAUSED ||
    enrollment.campaign.status !== CampaignStatus.ACTIVE
  ) {
    await prisma.sequenceEnrollment.update({
      where: { id: enrollment.id },
      data: {
        status: SequenceEnrollmentStatus.PAUSED,
        nextSendAt: null
      }
    });
    await writeEvent(enrollment.id, "step_skipped", { reason: "campaign_paused" }, correlationId);
    return;
  }

  if (enrollment.sendingIdentity.status !== SendingIdentityStatus.ACTIVE) {
    await writeEvent(enrollment.id, "step_skipped", { reason: "sending_identity_inactive" }, correlationId);
    return;
  }

  if (enrollment.sendingIdentity.domainType !== SendingIdentityDomainType.SENDING_SUBDOMAIN) {
    await writeEvent(enrollment.id, "step_skipped", { reason: "sending_identity_invalid_domain_type" }, correlationId);
    return;
  }

  const providerNotReadyForSendgrid =
    enrollment.sendingIdentity.providerType === "SENDGRID" && enrollment.sendingIdentity.providerAuthStatus !== "VERIFIED";
  if (providerNotReadyForSendgrid) {
    const reasonCode = "sendgrid_provider_not_ready_for_send";
    await writeEvent(
      enrollment.id,
      "step_skipped",
      {
        reason: "sending_identity_provider_not_ready",
        reasonCode,
        providerType: enrollment.sendingIdentity.providerType,
        providerAuthStatus: enrollment.sendingIdentity.providerAuthStatus,
        providerExternalId: enrollment.sendingIdentity.providerExternalId ?? null,
        providerFailureReasonCode: enrollment.sendingIdentity.providerFailureReasonCode ?? null
      },
      correlationId
    );
    return;
  }

  const replyDetected = await prisma.reply.count({
    where: {
      thread: {
        campaignId: enrollment.campaignId,
        contactId: enrollment.contactId
      }
    }
  });

  if (replyDetected > 0) {
    await stopEnrollment(
      enrollment.id,
      SequenceEnrollmentStatus.STOPPED_ON_REPLY,
      "sequence_stopped_on_reply",
      correlationId
    );
    return;
  }

  const suppressionDetected = await prisma.suppressionRecord.count({
    where: {
      activeFlag: true,
      AND: [
        {
          OR: [{ cooldownEndsAt: null }, { cooldownEndsAt: { gt: new Date() } }]
        },
        {
          OR: [
            { scope: SuppressionScope.GLOBAL },
            { scope: SuppressionScope.CLIENT, clientId: enrollment.campaign.clientId },
            { scope: SuppressionScope.CAMPAIGN, campaignId: enrollment.campaignId }
          ]
        },
        {
          OR: [
            { contactId: enrollment.contactId },
            { email: enrollment.contact.email },
            { contactId: null, email: null }
          ]
        }
      ]
    }
  });

  if (suppressionDetected > 0) {
    await stopEnrollment(
      enrollment.id,
      SequenceEnrollmentStatus.STOPPED_ON_SUPPRESSION,
      "sequence_stopped_on_suppression",
      correlationId
    );
    return;
  }

  const bounceDetected = await prisma.message.count({
    where: {
      sequenceEnrollmentId: enrollment.id,
      status: MessageStatus.BOUNCED
    }
  });

  if (bounceDetected > 0) {
    await stopEnrollment(
      enrollment.id,
      SequenceEnrollmentStatus.STOPPED_ON_BOUNCE,
      "sequence_stopped_on_bounce",
      correlationId
    );
    return;
  }

  const nextStepNumber = enrollment.currentStepNumber + 1;
  if (nextStepNumber > enrollment.maxSteps) {
    await prisma.sequenceEnrollment.update({
      where: { id: enrollment.id },
      data: {
        status: SequenceEnrollmentStatus.COMPLETED,
        nextSendAt: null
      }
    });
    await writeEvent(enrollment.id, "sequence_completed", { completedAt: new Date().toISOString() }, correlationId);
    return;
  }

  const existingThread = await prisma.thread.findFirst({
    where: {
      campaignId: enrollment.campaignId,
      contactId: enrollment.contactId
    }
  });

  const runtimeTenantScope = resolveRuntimeTenantScope({
    campaignType: enrollment.campaign.campaignType,
    campaignClientId: enrollment.campaign.clientId,
    ownerAccountId: enrollment.contact.accountId
  });

  const thread =
    existingThread ??
    (await prisma.thread.create({
      data: {
        clientId: runtimeTenantScope.campaignType === "AGENCY" ? runtimeTenantScope.clientId : null,
        campaignId: enrollment.campaignId,
        accountId: enrollment.contact.accountId,
        contactId: enrollment.contactId,
        threadStatus: ThreadStatus.AUTOMATED_ACTIVE,
        ownershipType: ThreadOwnershipType.SYSTEM
      }
    }));

  const composition = await resolveCompositionArtifact({
    enrollment,
    stepNumber: nextStepNumber,
    correlationId
  });

  if (composition.artifact.reviewRequired || composition.run.status === "REVIEW_REQUIRED") {
    await prisma.sequenceEnrollment.update({
      where: { id: enrollment.id },
      data: {
        status: SequenceEnrollmentStatus.PAUSED,
        nextSendAt: null
      }
    });

    await writeEvent(
      enrollment.id,
      "composition_review_required",
      {
        compositionRunId: composition.run.id,
        renderedArtifactId: composition.artifact.id,
        compositionMode: composition.run.compositionMode,
        reviewReason:
          typeof (composition.run as Record<string, unknown>).reviewReason === "string"
            ? ((composition.run as Record<string, unknown>).reviewReason as string)
            : null,
        guardrailOutcome:
          typeof (composition.artifact as Record<string, unknown>).guardrailOutcome === "string"
            ? ((composition.artifact as Record<string, unknown>).guardrailOutcome as string)
            : null
      },
      correlationId
    );

    return;
  }

  const message = await prisma.message.create({
    data: {
      threadId: thread.id,
      sequenceEnrollmentId: enrollment.id,
      direction: MessageDirection.OUTBOUND,
      messageType: MessageType.AUTOMATED,
      sendingIdentityId: enrollment.sendingIdentityId,
      subject: composition.artifact.subjectRendered,
      bodyRendered: composition.artifact.bodyRendered,
      templateId: composition.run.templateId ?? undefined,
      renderedArtifactId: composition.artifact.id,
      compositionRunId: composition.run.id,
      status: MessageStatus.QUEUED
    }
  });

  const sendResult = await sendViaSendGrid({
    messageId: message.id,
    campaignId: enrollment.campaignId,
    runtimeTenantScope,
    threadId: thread.id,
    enrollmentId: enrollment.id,
    contactId: enrollment.contactId,
    fromEmail: enrollment.sendingIdentity.fromEmail,
    fromName: enrollment.sendingIdentity.fromName,
    toEmail: enrollment.contact.email,
    subject: message.subject,
    bodyRendered: message.bodyRendered
  });

  if (!sendResult.accepted) {
    await prisma.sequenceEnrollment.update({
      where: { id: enrollment.id },
      data: {
        status: SequenceEnrollmentStatus.FAILED,
        nextSendAt: null
      }
    });

    await writeEvent(enrollment.id, "sequence_send_failed", {
      messageId: message.id,
      reason: sendResult.reason
    }, correlationId);
    return;
  }

  await writeEvent(
    enrollment.id,
    "composition_send_metadata",
    {
      messageId: message.id,
      compositionRunId: composition.run.id,
      renderedArtifactId: composition.artifact.id,
      compositionMode: composition.run.compositionMode,
      reusedArtifact: composition.reused
    },
    correlationId
  );

  const stepDefinitions = parseStepDefinitions(enrollment.campaign.sequencePreset.stepDefinitions);
  const waitDays = resolveWaitDaysForStep(stepDefinitions, nextStepNumber);
  const from = new Date(Date.now() + waitDays * 24 * 60 * 60 * 1000);
  const computedNextSendAt = computeNextSendAt({
    from,
    recipientTimezone: enrollment.recipientTimezone,
    allowedSendDays: enrollment.allowedSendDays,
    sendWindowStartLocal: enrollment.sendWindowLocalStart,
    sendWindowEndLocal: enrollment.sendWindowLocalEnd
  });

  const isFinalStep = nextStepNumber >= enrollment.maxSteps;
  await prisma.sequenceEnrollment.update({
    where: { id: enrollment.id },
    data: {
      status: isFinalStep ? SequenceEnrollmentStatus.COMPLETED : SequenceEnrollmentStatus.ACTIVE,
      currentStepNumber: nextStepNumber,
      lastSendAt: new Date(),
      nextSendAt: isFinalStep ? null : computedNextSendAt
    }
  });

  if (isFinalStep) {
    await writeEvent(enrollment.id, "sequence_completed", { completedAt: new Date().toISOString() }, correlationId);
  } else {
    await writeEvent(enrollment.id, "step_queued", {
      stepNumber: nextStepNumber + 1,
      nextSendAt: computedNextSendAt.toISOString()
    }, correlationId);
  }
}

async function processLlmAssistExecution(data: ProcessLlmAssistExecutionJobData): Promise<void> {
  const url = `${env.NEXT_PUBLIC_API_BASE_URL}/ingestion-llm-assist/executions/${encodeURIComponent(data.executionId)}/process`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-llm-execution-token": env.LLM_EXECUTION_INTERNAL_TOKEN,
      "x-client-request-id": data.correlationId
    },
    body: JSON.stringify({
      candidateType: data.candidateType,
      candidateId: data.candidateId,
      enqueuedAt: data.enqueuedAt
    })
  });

  if (!response.ok) {
    const raw = await response.text().catch(() => "");
    const summary = raw.slice(0, 400);
    throw new Error(`llm_assist_execution_http_${response.status}:${summary || "empty"}`);
  }

  log("llm_assist_execution_processed", {
    executionId: data.executionId,
    candidateType: data.candidateType,
    candidateId: data.candidateId
  });
}

async function processOutboundCompositionJob(data: ProcessOutboundCompositionJobData) {
  const url = `${env.NEXT_PUBLIC_API_BASE_URL}/outbound-composition/process`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-outbound-composition-token": outboundCompositionInternalToken,
      "x-client-request-id": data.correlationId ?? randomUUID()
    },
    body: JSON.stringify({
      sequenceEnrollmentId: data.sequenceEnrollmentId,
      stepNumber: data.stepNumber,
      forceRerun: data.forceRerun
    })
  });

  if (!response.ok) {
    const raw = await response.text().catch(() => "");
    const summary = raw.slice(0, 400);
    throw new Error(`outbound_composition_http_${response.status}:${summary || "empty"}`);
  }

  const parsed = (await response.json().catch(() => null)) as {
    run?: Record<string, unknown>;
    artifact?: Record<string, unknown>;
    reused?: boolean;
  } | null;

  if (!parsed?.run || !parsed?.artifact) {
    throw new Error("outbound_composition_invalid_payload");
  }

  return {
    run: parsed.run as {
      id: string;
      compositionMode: string;
      templateId?: string | null;
    },
    artifact: parsed.artifact as {
      id: string;
      subjectRendered: string;
      bodyRendered: string;
    },
    reused: parsed.reused === true
  };
}

async function processCandidateResearchJob(data: CandidateResearchJobData): Promise<void> {
  const url = `${env.NEXT_PUBLIC_API_BASE_URL}/ingestion/research/runs/${encodeURIComponent(data.runId)}/process`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-candidate-research-token": env.LLM_EXECUTION_INTERNAL_TOKEN,
      "x-client-request-id": data.correlationId
    },
    body: JSON.stringify({
      mode: data.mode,
      runId: data.runId,
      attemptNumber: data.attemptNumber,
      enqueuedAt: data.enqueuedAt,
      promptVersion: data.promptVersion,
      toolPolicyVersion: data.toolPolicyVersion
    })
  });

  if (!response.ok) {
    const raw = await response.text().catch(() => "");
    const summary = raw.slice(0, 400);
    throw new Error(`candidate_research_http_${response.status}:${summary || "empty"}`);
  }

  log("candidate_research_processed", {
    runId: data.runId,
    mode: data.mode,
    correlationId: data.correlationId
  });
}

function isWeeklyRetryableError(message: string): boolean {
  const normalized = message.toLowerCase();
  return (
    normalized.includes("timeout") ||
    normalized.includes("network") ||
    normalized.includes("redis") ||
    normalized.includes("object storage") ||
    normalized.includes("database") ||
    normalized.includes("http_5")
  );
}

async function processWeeklyReportGeneration(data: ProcessWeeklyReportGenerationJobData): Promise<void> {
  await prisma.eventLedgerEntry.create({
    data: {
      entityType: "weekly_report_runtime",
      entityId: data.correlationId,
      eventType: "reports.weekly_report.claimed",
      eventSource: EventSource.SCHEDULED_JOB,
      normalizedPayload: {
        clientId: data.clientId,
        generationSource: data.generationSource,
        retryAttempt: data.retryAttempt,
        claimedAt: new Date().toISOString()
      } as Prisma.InputJsonValue
    }
  });

  const url = `${env.NEXT_PUBLIC_API_BASE_URL}/reports/internal/weekly/process`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-weekly-report-token": weeklyReportInternalToken,
      "x-client-request-id": data.correlationId
    },
    body: JSON.stringify(data)
  });

  if (!response.ok) {
    const raw = await response.text().catch(() => "");
    const summary = raw.slice(0, 400);
    const message = `weekly_report_http_${response.status}:${summary || "empty"}`;

    if (isWeeklyRetryableError(message) && data.retryAttempt < 2) {
      const nextAttempt = data.retryAttempt + 1;
      const jitterMs = Math.floor(Math.random() * 5000);
      const delay = Math.min(60_000, 10_000 * 2 ** data.retryAttempt + jitterMs);
      const retryPayload: ProcessWeeklyReportGenerationJobData = {
        ...data,
        retryAttempt: nextAttempt,
        generationSource: "replay",
        enqueuedAt: new Date().toISOString()
      };

      await prisma.eventLedgerEntry.create({
        data: {
          entityType: "weekly_report_runtime",
          entityId: data.correlationId,
          eventType: "reports.weekly_report.retry_scheduled",
          eventSource: EventSource.SCHEDULED_JOB,
          normalizedPayload: {
            clientId: data.clientId,
            fromAttempt: data.retryAttempt,
            toAttempt: nextAttempt,
            delayMs: delay,
            error: message
          } as Prisma.InputJsonValue
        }
      });

      await weeklyReportQueue.add(WEEKLY_REPORT_PROCESS_JOB_NAME, retryPayload, { delay });
      return;
    }

    throw new Error(message);
  }

  await prisma.eventLedgerEntry.create({
    data: {
      entityType: "weekly_report_runtime",
      entityId: data.correlationId,
      eventType: "reports.weekly_report.worker_completed",
      eventSource: EventSource.SCHEDULED_JOB,
      normalizedPayload: {
        clientId: data.clientId,
        generationSource: data.generationSource,
        retryAttempt: data.retryAttempt,
        completedAt: new Date().toISOString()
      } as Prisma.InputJsonValue
    }
  });

  log("weekly_report_processed", {
    clientId: data.clientId,
    correlationId: data.correlationId,
    retryAttempt: data.retryAttempt
  });
}

async function stopEnrollment(
  enrollmentId: string,
  status: SequenceEnrollmentStatus,
  action: string,
  correlationId?: string
) {
  await prisma.sequenceEnrollment.update({
    where: { id: enrollmentId },
    data: {
      status,
      nextSendAt: null
    }
  });

  await writeEvent(enrollmentId, action, { stoppedAt: new Date().toISOString() }, correlationId);
}

async function resolveCompositionArtifact(input: {
  enrollment: Awaited<ReturnType<typeof prisma.sequenceEnrollment.findUnique>> & {
    campaign: { templateSet: unknown; sequencePresetId: string; offerProfileId: string; clientProfileId: string };
    contact: { id: string; firstName: string; accountId: string };
  };
  stepNumber: number;
  correlationId?: string;
}) {
  if (outboundCompositionQueueEnabled) {
    const queued = await outboundCompositionQueue.add(
      JOB_NAMES.COMPOSE_SEQUENCE_STEP,
      {
        sequenceEnrollmentId: input.enrollment.id,
        campaignId: input.enrollment.campaignId,
        stepNumber: input.stepNumber,
        enqueuedAt: new Date().toISOString(),
        correlationId: input.correlationId
      },
      {
        jobId: `${input.enrollment.id}:${input.stepNumber}`
      }
    );

    const waited = (await queued.waitUntilFinished(outboundCompositionQueueEvents, 120_000)) as {
      runId: string;
      renderedArtifactId: string;
      compositionMode: string;
      reused: boolean;
    };

    const hydrated = await prisma.outboundCompositionRun.findUnique({
      where: { id: waited.runId },
      include: { renderedArtifact: true }
    });

    if (!hydrated?.renderedArtifact) {
      throw new Error("outbound_composition_hydration_failed");
    }

    return {
      run: hydrated,
      artifact: hydrated.renderedArtifact,
      reused: waited.reused
    };
  }

  const composed = await processOutboundCompositionJob({
    sequenceEnrollmentId: input.enrollment.id,
    campaignId: input.enrollment.campaignId,
    stepNumber: input.stepNumber,
    mode: "DETERMINISTIC_TEMPLATE",
    enqueuedAt: new Date().toISOString(),
    correlationId: input.correlationId
  });

  await writeEvent(
    input.enrollment.id,
    "composition_artifact_ready",
    {
      runId: composed.run.id,
      renderedArtifactId: composed.artifact.id,
      stepNumber: input.stepNumber,
      reused: composed.reused
    },
    input.correlationId
  );

  const hydrated = await prisma.outboundCompositionRun.findUnique({
    where: { id: composed.run.id },
    include: { renderedArtifact: true }
  });

  if (!hydrated?.renderedArtifact) {
    throw new Error("outbound_composition_hydration_failed");
  }

  return {
    run: hydrated,
    artifact: hydrated.renderedArtifact,
    reused: composed.reused
  };
}

async function writeEvent(
  entityId: string,
  action: string,
  payload: Record<string, unknown>,
  correlationId?: string
) {
  await prisma.eventLedgerEntry.create({
    data: {
      entityType: "sequence_enrollment",
      entityId,
      eventType: `sequence-enrollments.${action}`,
      eventSource: EventSource.SCHEDULED_JOB,
      normalizedPayload: {
        ...payload,
        ...(correlationId ? { correlationId } : {})
      } as Prisma.InputJsonValue
    }
  });
}

async function sendViaSendGrid(input: {
  messageId: string;
  campaignId: string;
  runtimeTenantScope: RuntimeTenantScope;
  threadId: string;
  enrollmentId: string;
  contactId: string;
  fromEmail: string;
  fromName: string;
  toEmail: string;
  subject: string;
  bodyRendered: string;
}): Promise<{ accepted: true } | { accepted: false; reason: string }> {
  const sendgridKey = env.SENDGRID_API_KEY?.trim();
  const allowMockDelivery =
    env.APP_ENV === "local" && (env as Record<string, unknown>).ALLOW_MOCK_EMAIL_DELIVERY === true;

  if (!sendgridKey) {
    const reason = allowMockDelivery ? "mock_delivery_enabled" : "provider_config_missing";
    if (allowMockDelivery) {
      await prisma.message.update({
        where: { id: input.messageId },
        data: {
          status: MessageStatus.SENT,
          providerMessageId: `mock-${Date.now()}`
        }
      });

      await prisma.eventLedgerEntry.create({
        data: {
          entityType: "message",
          entityId: input.messageId,
          eventType: "messages.email_sent",
          eventSource: EventSource.SYSTEM_RULE,
          normalizedPayload: {
            provider: "sendgrid",
            mode: "mock",
            reasonCode: reason
          } as Prisma.InputJsonValue
        }
      });

      return { accepted: true };
    }

    await prisma.message.update({
      where: { id: input.messageId },
      data: { status: MessageStatus.FAILED }
    });

    await prisma.eventLedgerEntry.create({
      data: {
        entityType: "message",
        entityId: input.messageId,
        eventType: "messages.email_send_failed",
        eventSource: EventSource.SYSTEM_RULE,
        normalizedPayload: {
          reason,
          reasonCode: reason
        } as Prisma.InputJsonValue
      }
    });

    return { accepted: false, reason };
  }

  if (!sendgridKey.startsWith("SG.")) {
    const reason = "provider_config_invalid";
    await prisma.message.update({
      where: { id: input.messageId },
      data: { status: MessageStatus.FAILED }
    });

    await prisma.eventLedgerEntry.create({
      data: {
        entityType: "message",
        entityId: input.messageId,
        eventType: "messages.email_send_failed",
        eventSource: EventSource.SYSTEM_RULE,
        normalizedPayload: {
          reason,
          reasonCode: reason
        } as Prisma.InputJsonValue
      }
    });

    return { accepted: false, reason };
  }

  if (sendgridKey.startsWith("SG.TEST") && !allowMockDelivery) {
    const reason = "mock_mode_forbidden";
    await prisma.message.update({
      where: { id: input.messageId },
      data: { status: MessageStatus.FAILED }
    });

    await prisma.eventLedgerEntry.create({
      data: {
        entityType: "message",
        entityId: input.messageId,
        eventType: "messages.email_send_failed",
        eventSource: EventSource.SYSTEM_RULE,
        normalizedPayload: {
          reason,
          reasonCode: reason
        } as Prisma.InputJsonValue
      }
    });

    return { accepted: false, reason };
  }

  const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${sendgridKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: {
        email: input.fromEmail,
        name: input.fromName
      },
      personalizations: [
        {
          to: [{ email: input.toEmail }],
          custom_args: {
            messageId: input.messageId,
            campaignId: input.campaignId,
            campaignType: input.runtimeTenantScope.campaignType,
            ...(input.runtimeTenantScope.campaignType === "AGENCY"
              ? { clientId: input.runtimeTenantScope.clientId }
              : { ownerAccountId: input.runtimeTenantScope.ownerAccountId }),
            threadId: input.threadId,
            enrollmentId: input.enrollmentId,
            contactId: input.contactId
          }
        }
      ],
      subject: input.subject,
      content: [
        {
          type: "text/plain",
          value: input.bodyRendered
        }
      ]
    })
  });

  if (!response.ok) {
    const reason = `sendgrid_http_${response.status}`;

    await prisma.message.update({
      where: { id: input.messageId },
      data: { status: MessageStatus.FAILED }
    });

    await prisma.eventLedgerEntry.create({
      data: {
        entityType: "message",
        entityId: input.messageId,
        eventType: "messages.email_send_failed",
        eventSource: EventSource.SYSTEM_RULE,
        normalizedPayload: {
          reason
        } as Prisma.InputJsonValue
      }
    });

    return { accepted: false, reason };
  }

  const providerMessageId = response.headers.get("x-message-id") ?? undefined;

  await prisma.message.update({
    where: { id: input.messageId },
    data: {
      status: MessageStatus.SENT,
      providerMessageId
    }
  });

  await prisma.eventLedgerEntry.create({
    data: {
      entityType: "message",
      entityId: input.messageId,
      eventType: "messages.email_sent",
      eventSource: EventSource.SYSTEM_RULE,
      normalizedPayload: {
        provider: "sendgrid",
        providerMessageId
      } as Prisma.InputJsonValue
    }
  });

  return { accepted: true };
}

function resolveRuntimeTenantScope(input: {
  campaignType: CampaignType | null;
  campaignClientId: string | null;
  ownerAccountId: string;
}): RuntimeTenantScope {
  if (input.campaignType === CampaignType.AGENCY) {
    const clientId = input.campaignClientId?.trim();
    if (!clientId) {
      throw new Error("agency_campaign_requires_client_context");
    }
    return { campaignType: "AGENCY", clientId };
  }

  if (input.campaignType === CampaignType.BUSINESS) {
    return {
      campaignType: "BUSINESS",
      ownerAccountId: input.ownerAccountId
    };
  }

  const inferredAgencyClientId = input.campaignClientId?.trim();
  if (inferredAgencyClientId) {
    return { campaignType: "AGENCY", clientId: inferredAgencyClientId };
  }

  return {
    campaignType: "BUSINESS",
    ownerAccountId: input.ownerAccountId
  };
}

async function shutdown() {
  log("shutdown_started", { workerCount: workers.length });
  clearInterval(heartbeatTimer);
  await Promise.all(workers.map((worker) => worker.close()));
  await sendSequenceStepQueue.close();
  await ingestionLlmAssistQueue.close();
  await candidateResearchQueue.close();
  await weeklyReportQueue.close();
  await sendingIdentityDnsVerificationQueue.close();
  log("shutdown_complete");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

void writeRuntimeHeartbeat("runtime.online").catch((error) => {
  log("runtime_online_write_failed", {
    error: error instanceof Error ? error.message : String(error)
  });
});

log("online", { workerCount: workers.length });
