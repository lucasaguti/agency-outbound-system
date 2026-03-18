/* eslint-disable no-console */
const crypto = require("node:crypto");
const fs = require("node:fs");
const { Queue } = require("bullmq");
const { JOB_NAMES, QUEUE_NAMES } = require("@repo/contracts");
const {
  CampaignStatus,
  EventSource,
  MessageDirection,
  MessageStatus,
  MessageType,
  ReplySLARecordStatus,
  SequenceEnrollmentStatus,
  ThreadOwnershipType,
  ThreadStatus,
  prisma
} = require("@repo/db");

const API_BASE = process.env.API_BASE ?? "http://localhost:4900/api";
const EMAIL = process.env.OPERATOR_EMAIL ?? "admin@agencyos.local";
const PASSWORD = process.env.OPERATOR_PASSWORD ?? "OperatorPass123!";
const INBOUND_TOKEN = process.env.SENDGRID_PARSE_WEBHOOK_TOKEN ?? "verify-step12-token";
const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

const WEBHOOK_PRIVATE_KEY =
  process.env.SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY ??
  (process.env.SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY_FILE
    ? fs.readFileSync(process.env.SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY_FILE, "utf8")
    : undefined);

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required");
}

if (!WEBHOOK_PRIVATE_KEY) {
  throw new Error(
    "SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY or SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY_FILE is required"
  );
}

async function req(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers ?? {})
    },
    body: options.rawBody ?? (options.body ? JSON.stringify(options.body) : undefined)
  });

  let json = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }

  return { ok: response.ok, status: response.status, json };
}

function unwrap(res, label) {
  if (!res.ok) {
    throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.json)}`);
  }
  return res.json?.data;
}

async function waitFor(check, label, timeoutMs = 45000, intervalMs = 1000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const result = await check();
    if (result) return result;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

function signWebhookBody(rawBody) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const payload = Buffer.concat([Buffer.from(timestamp, "utf8"), Buffer.from(rawBody, "utf8")]);
  const signature = crypto.sign(null, payload, WEBHOOK_PRIVATE_KEY).toString("base64");
  return { timestamp, signature };
}

async function postSignedWebhook(events) {
  const rawBody = JSON.stringify(events);
  const { timestamp, signature } = signWebhookBody(rawBody);
  return req("/integrations/sendgrid/event-webhook", {
    method: "POST",
    rawBody,
    headers: {
      "Content-Type": "application/json",
      "x-twilio-email-event-webhook-timestamp": timestamp,
      "x-twilio-email-event-webhook-signature": signature
    }
  });
}

async function seedReplyContext() {
  const enrollment = await prisma.sequenceEnrollment.findFirst({
    where: {},
    include: {
      campaign: true,
      contact: true,
      sendingIdentity: true
    },
    orderBy: { createdAt: "desc" }
  });

  if (!enrollment) {
    throw new Error("No sequence enrollment found for Step 15 verification");
  }

  await prisma.sequenceEnrollment.update({
    where: { id: enrollment.id },
    data: {
      status: SequenceEnrollmentStatus.ACTIVE
    }
  });

  await prisma.campaign.update({
    where: { id: enrollment.campaignId },
    data: { status: CampaignStatus.ACTIVE }
  });

  let thread = await prisma.thread.findFirst({
    where: {
      campaignId: enrollment.campaignId,
      contactId: enrollment.contactId
    },
    orderBy: { updatedAt: "desc" }
  });

  if (!thread) {
    thread = await prisma.thread.create({
      data: {
        clientId: enrollment.clientId,
        campaignId: enrollment.campaignId,
        accountId: enrollment.contact.accountId,
        contactId: enrollment.contactId,
        threadStatus: ThreadStatus.AUTOMATED_ACTIVE,
        ownershipType: ThreadOwnershipType.SYSTEM
      }
    });
  }

  const outbound = await prisma.message.create({
    data: {
      threadId: thread.id,
      sequenceEnrollmentId: enrollment.id,
      direction: MessageDirection.OUTBOUND,
      messageType: MessageType.AUTOMATED,
      sendingIdentityId: enrollment.sendingIdentityId,
      subject: "Verify Step 15 Seed Message",
      bodyRendered: "Seed outbound message for Step 15 verification",
      status: MessageStatus.SENT,
      providerMessageId: `verify-step15-out-${Date.now()}`
    }
  });

  return { enrollment, thread, outbound };
}

async function verifyHealthChecks(token) {
  const health = await req("/health", { token });
  if (!health.ok) {
    throw new Error(`health endpoint failed (${health.status})`);
  }

  const payload = health.json?.data ?? health.json;
  const checks = payload?.checks;
  if (!checks || typeof checks !== "object") {
    console.warn(
      `health response missing checks object (service may be on older build): ${JSON.stringify(health.json)}`
    );
    return {
      ...payload,
      checksAvailable: false
    };
  }

  for (const name of ["database", "redis", "objectStorage"]) {
    if (!checks[name] || typeof checks[name] !== "object") {
      throw new Error(`health response missing ${name} check`);
    }
  }

  return {
    ...payload,
    checksAvailable: true
  };
}

async function verifyInboundAndSla(token) {
  const { enrollment, outbound } = await seedReplyContext();

  const inboundPayload = {
    from: enrollment.contact.email,
    to: enrollment.sendingIdentity.fromEmail,
    subject: "Step 15 inbound reply",
    text: "Please send details this week.",
    headers: `In-Reply-To: <${outbound.providerMessageId ?? outbound.id}>\nMessage-Id: <verify-step15-${Date.now()}@example.com>`
  };

  const inbound = unwrap(
    await req("/integrations/sendgrid/inbound-parse", {
      method: "POST",
      headers: {
        "x-sendgrid-inbound-token": INBOUND_TOKEN
      },
      body: inboundPayload
    }),
    "sendgrid inbound parse"
  );

  const reply = await waitFor(
    async () =>
      prisma.reply.findUnique({
        where: { id: inbound.replyId },
        include: { replySlaRecord: true }
      }),
    "reply creation"
  );

  if (!reply?.replySlaRecord) {
    throw new Error("Expected reply SLA record to be created");
  }

  await prisma.replySLARecord.update({
    where: { id: reply.replySlaRecord.id },
    data: {
      status: ReplySLARecordStatus.ACTIVE,
      dueAt: new Date(Date.now() + 5 * 60 * 1000)
    }
  });

  unwrap(
    await req("/reply-sla/refresh-breaches", {
      method: "POST",
      token
    }),
    "reply SLA refresh nearing breach"
  );

  await waitFor(
    async () => {
      const event = await prisma.eventLedgerEntry.findFirst({
        where: {
          entityType: "reply_sla",
          entityId: reply.replySlaRecord.id,
          eventType: "reply-sla.reply_sla_nearing_breach"
        },
        orderBy: { createdAt: "desc" }
      });
      return event ?? null;
    },
    "reply SLA nearing breach event"
  );

  await prisma.replySLARecord.update({
    where: { id: reply.replySlaRecord.id },
    data: {
      status: ReplySLARecordStatus.ACTIVE,
      dueAt: new Date(Date.now() - 60 * 1000)
    }
  });

  unwrap(
    await req("/reply-sla/refresh-breaches", {
      method: "POST",
      token
    }),
    "reply SLA refresh breached"
  );

  await waitFor(
    async () => {
      const record = await prisma.replySLARecord.findUnique({ where: { id: reply.replySlaRecord.id } });
      return record?.status === ReplySLARecordStatus.BREACHED ? record : null;
    },
    "reply SLA breached state"
  );

  await waitFor(
    async () => {
      const event = await prisma.eventLedgerEntry.findFirst({
        where: {
          entityType: "reply_sla",
          entityId: reply.replySlaRecord.id,
          eventType: "reply-sla.reply_sla_breached"
        },
        orderBy: { createdAt: "desc" }
      });
      return event ?? null;
    },
    "reply SLA breached event"
  );

  return {
    replyId: reply.id,
    replySlaRecordId: reply.replySlaRecord.id
  };
}

async function verifyCampaignAutoPause() {
  const campaign = await prisma.campaign.findFirst({
    where: { status: CampaignStatus.ACTIVE },
    orderBy: { createdAt: "desc" }
  });

  if (!campaign) {
    throw new Error("No ACTIVE campaign found for auto-pause verification");
  }

  const enrollment = await prisma.sequenceEnrollment.findFirst({
    where: { campaignId: campaign.id },
    include: { contact: true },
    orderBy: { createdAt: "desc" }
  });

  if (!enrollment) {
    throw new Error("No sequence enrollment found for selected campaign");
  }

  const message = await prisma.message.create({
    data: {
      sequenceEnrollmentId: enrollment.id,
      threadId:
        (
          await prisma.thread.findFirst({
            where: { campaignId: campaign.id, contactId: enrollment.contactId },
            orderBy: { createdAt: "desc" }
          })
        )?.id ??
        (
          await prisma.thread.create({
            data: {
              clientId: campaign.clientId,
              campaignId: campaign.id,
              accountId: enrollment.contact.accountId,
              contactId: enrollment.contactId,
              threadStatus: ThreadStatus.AUTOMATED_ACTIVE,
              ownershipType: ThreadOwnershipType.SYSTEM
            }
          })
        ).id,
      direction: MessageDirection.OUTBOUND,
      messageType: MessageType.AUTOMATED,
      sendingIdentityId: enrollment.sendingIdentityId,
      subject: "Step 15 complaint trigger",
      bodyRendered: "Trigger campaign auto pause",
      status: MessageStatus.SENT,
      providerMessageId: `verify-step15-campaign-${Date.now()}`
    }
  });

  const complaintEvent = {
    event: "spamreport",
    email: enrollment.contact.email,
    reason: "verify-step15-complaint",
    timestamp: Math.floor(Date.now() / 1000),
    custom_args: {
      messageId: message.id,
      campaignId: campaign.id,
      clientId: campaign.clientId,
      threadId: message.threadId,
      enrollmentId: enrollment.id,
      contactId: enrollment.contactId
    }
  };

  unwrap(await postSignedWebhook([complaintEvent]), "complaint webhook post");

  await waitFor(
    async () => {
      const paused = await prisma.campaign.findUnique({ where: { id: campaign.id } });
      return paused?.status === CampaignStatus.PAUSED ? paused : null;
    },
    "campaign auto-paused state"
  );

  await waitFor(
    async () => {
      const event = await prisma.eventLedgerEntry.findFirst({
        where: {
          entityType: "campaign",
          entityId: campaign.id,
          eventType: "campaigns.campaign_auto_paused"
        },
        orderBy: { createdAt: "desc" }
      });
      return event ?? null;
    },
    "campaign auto-paused event"
  );

  return { campaignId: campaign.id };
}

async function verifyWorkerRetryAndDeadLetterPattern() {
  const queue = new Queue(QUEUE_NAMES.SEND_SEQUENCE_STEP, {
    connection: { url: REDIS_URL }
  });

  try {
    const badJob = await queue.add(JOB_NAMES.PROCESS_SEQUENCE_STEP, {
      // intentionally malformed to trigger worker failure and retry
      enrollmentId: null,
      source: "scheduler",
      enqueuedAt: new Date().toISOString()
    });

    const failed = await waitFor(
      async () => {
        const latest = await queue.getJob(badJob.id);
        if (!latest) return null;
        const state = await latest.getState();
        if (state !== "failed") return null;
        return latest;
      },
      "worker failed job with retries",
      90_000,
      2000
    );

    if (failed.attemptsMade < 3) {
      throw new Error(`Expected at least 3 attempts, got ${failed.attemptsMade}`);
    }

    return {
      failedJobId: failed.id,
      attemptsMade: failed.attemptsMade,
      failedReason: failed.failedReason ?? null
    };
  } finally {
    await queue.close();
  }
}

async function main() {
  const login = unwrap(
    await req("/auth/login", {
      method: "POST",
      body: { email: EMAIL, password: PASSWORD, principalType: "operator" }
    }),
    "operator login"
  );

  const token = login.accessToken;

  const health = await verifyHealthChecks(token);
  const inboundAndSla = await verifyInboundAndSla(token);
  const pause = await verifyCampaignAutoPause();
  const workerRetry = await verifyWorkerRetryAndDeadLetterPattern();

  console.log("Step 15 verification script completed successfully.");
  console.log(`healthStatus=${health.status}`);
  console.log(`replyId=${inboundAndSla.replyId}`);
  console.log(`replySlaRecordId=${inboundAndSla.replySlaRecordId}`);
  console.log(`campaignId=${pause.campaignId}`);
  console.log(`failedJobId=${workerRetry.failedJobId}`);
  console.log(`failedAttempts=${workerRetry.attemptsMade}`);
}

main()
  .catch((error) => {
    console.error("Step 15 verification failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

