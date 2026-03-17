import { loadAppEnv } from "@repo/config";
import {
  JOB_NAMES,
  QUEUE_NAMES,
  computeNextSendAt,
  parseStepDefinitions,
  resolveWaitDaysForStep,
  type ProcessSequenceStepJobData
} from "@repo/contracts";
import {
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
import { Queue, Worker } from "bullmq";

const env = loadAppEnv();

const connection = {
  url: env.REDIS_URL
};

const sendSequenceStepQueue = new Queue(QUEUE_NAMES.SEND_SEQUENCE_STEP, { connection });

const workers = [
  new Worker(
    QUEUE_NAMES.SEND_SEQUENCE_STEP,
    async (job) => {
      if (job.name === JOB_NAMES.ENQUEUE_DUE_SEQUENCE_STEPS) {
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
            source: "scheduler"
          };

          await sendSequenceStepQueue.add(JOB_NAMES.PROCESS_SEQUENCE_STEP, payload, {
            removeOnComplete: true,
            removeOnFail: 50,
            attempts: 1
          });

          await writeEvent(enrollment.id, "step_queued", {
            stepNumber: enrollment.currentStepNumber + 1,
            reason: "scheduler_due"
          });
        }

        return { enqueuedCount: due.length };
      }

      if (job.name === JOB_NAMES.PROCESS_SEQUENCE_STEP) {
        const data = job.data as ProcessSequenceStepJobData;
        await processSequenceStep(data.enrollmentId);
        return { processed: true };
      }

      // eslint-disable-next-line no-console
      console.log(`[worker] queue=${QUEUE_NAMES.SEND_SEQUENCE_STEP} job=${job.name} id=${job.id}`, job.data);
      return null;
    },
    { connection }
  ),
  ...Object.values(QUEUE_NAMES)
    .filter((queueName) => queueName !== QUEUE_NAMES.SEND_SEQUENCE_STEP)
    .map(
      (queueName) =>
        new Worker(
          String(queueName),
          async (job) => {
            // eslint-disable-next-line no-console
            console.log(`[worker] queue=${queueName} job=${job.name} id=${job.id}`, job.data);
          },
          { connection }
        )
    )
];

async function processSequenceStep(enrollmentId: string) {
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
    await writeEvent(enrollment.id, "step_skipped", { reason: "campaign_paused" });
    return;
  }

  if (enrollment.sendingIdentity.status !== SendingIdentityStatus.ACTIVE) {
    await writeEvent(enrollment.id, "step_skipped", { reason: "sending_identity_inactive" });
    return;
  }

  if (enrollment.sendingIdentity.domainType !== SendingIdentityDomainType.SENDING_SUBDOMAIN) {
    await writeEvent(enrollment.id, "step_skipped", { reason: "sending_identity_invalid_domain_type" });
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
    await stopEnrollment(enrollment.id, SequenceEnrollmentStatus.STOPPED_ON_REPLY, "sequence_stopped_on_reply");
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
      "sequence_stopped_on_suppression"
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
    await stopEnrollment(enrollment.id, SequenceEnrollmentStatus.STOPPED_ON_BOUNCE, "sequence_stopped_on_bounce");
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
    await writeEvent(enrollment.id, "sequence_completed", { completedAt: new Date().toISOString() });
    return;
  }

  const existingThread = await prisma.thread.findFirst({
    where: {
      campaignId: enrollment.campaignId,
      contactId: enrollment.contactId
    }
  });

  const thread =
    existingThread ??
    (await prisma.thread.create({
      data: {
        clientId: enrollment.campaign.clientId,
        campaignId: enrollment.campaignId,
        accountId: enrollment.contact.accountId,
        contactId: enrollment.contactId,
        threadStatus: ThreadStatus.AUTOMATED_ACTIVE,
        ownershipType: ThreadOwnershipType.SYSTEM
      }
    }));

  const message = await prisma.message.create({
    data: {
      threadId: thread.id,
      sequenceEnrollmentId: enrollment.id,
      direction: MessageDirection.OUTBOUND,
      messageType: MessageType.AUTOMATED,
      sendingIdentityId: enrollment.sendingIdentityId,
      subject: `Step ${nextStepNumber}`,
      bodyRendered: `Queued automated message for step ${nextStepNumber}.`,
      status: MessageStatus.QUEUED
    }
  });

  const sendResult = await sendViaSendGrid({
    messageId: message.id,
    campaignId: enrollment.campaignId,
    clientId: enrollment.campaign.clientId,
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
    });
    return;
  }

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
    await writeEvent(enrollment.id, "sequence_completed", { completedAt: new Date().toISOString() });
  } else {
    await writeEvent(enrollment.id, "step_queued", {
      stepNumber: nextStepNumber + 1,
      nextSendAt: computedNextSendAt.toISOString()
    });
  }
}

async function stopEnrollment(enrollmentId: string, status: SequenceEnrollmentStatus, action: string) {
  await prisma.sequenceEnrollment.update({
    where: { id: enrollmentId },
    data: {
      status,
      nextSendAt: null
    }
  });

  await writeEvent(enrollmentId, action, { stoppedAt: new Date().toISOString() });
}

async function writeEvent(entityId: string, action: string, payload: Record<string, unknown>) {
  await prisma.eventLedgerEntry.create({
    data: {
      entityType: "sequence_enrollment",
      entityId,
      eventType: `sequence-enrollments.${action}`,
      eventSource: EventSource.SCHEDULED_JOB,
      normalizedPayload: payload as Prisma.InputJsonValue
    }
  });
}

async function sendViaSendGrid(input: {
  messageId: string;
  campaignId: string;
  clientId: string;
  threadId: string;
  enrollmentId: string;
  contactId: string;
  fromEmail: string;
  fromName: string;
  toEmail: string;
  subject: string;
  bodyRendered: string;
}): Promise<{ accepted: true } | { accepted: false; reason: string }> {
  if (!env.SENDGRID_API_KEY) {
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
          reason: "missing_sendgrid_api_key"
        } as Prisma.InputJsonValue
      }
    });

    return { accepted: false, reason: "missing_sendgrid_api_key" };
  }

  const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.SENDGRID_API_KEY}`,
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
            clientId: input.clientId,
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

async function shutdown() {
  await Promise.all(workers.map((worker) => worker.close()));
  await sendSequenceStepQueue.close();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// eslint-disable-next-line no-console
console.log(`[worker] online with ${workers.length} workers`);
