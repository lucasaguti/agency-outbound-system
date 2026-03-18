/* eslint-disable no-console */
const {
  prisma,
  CampaignStatus,
  ReplySLARecordStatus,
  SequenceEnrollmentStatus,
  ThreadOwnershipType,
  ThreadStatus
} = require("@repo/db");

const API_BASE = process.env.API_BASE ?? "http://localhost:4900/api";
const EMAIL = process.env.OPERATOR_EMAIL ?? "admin@agencyos.local";
const PASSWORD = process.env.OPERATOR_PASSWORD ?? "OperatorPass123!";
const INBOUND_TOKEN = process.env.SENDGRID_PARSE_WEBHOOK_TOKEN ?? "verify-step12-token";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required");
}

async function req(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers ?? {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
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

async function main() {
  const login = unwrap(
    await req("/auth/login", {
      method: "POST",
      body: { email: EMAIL, password: PASSWORD, principalType: "operator" }
    }),
    "operator login"
  );

  const token = login.accessToken;

  const enrollment = await prisma.sequenceEnrollment.findFirst({
    where: {},
    include: {
      campaign: { include: { clientProfile: true } },
      contact: true,
      sendingIdentity: true,
      messages: { where: { direction: "OUTBOUND" }, orderBy: { createdAt: "desc" }, take: 1 }
    },
    orderBy: { createdAt: "desc" }
  });

  if (!enrollment) {
    throw new Error("No sequence enrollment found for active campaign");
  }

  const campaign = enrollment.campaign;

  if (campaign.status !== CampaignStatus.ACTIVE) {
    await prisma.campaign.update({
      where: { id: campaign.id },
      data: { status: CampaignStatus.ACTIVE }
    });
  }

  await prisma.sequenceEnrollment.update({
    where: { id: enrollment.id },
    data: {
      status: SequenceEnrollmentStatus.ACTIVE
    }
  });

  let thread = await prisma.thread.findFirst({
    where: {
      campaignId: campaign.id,
      contactId: enrollment.contactId
    },
    orderBy: { updatedAt: "desc" }
  });

  if (!thread) {
    thread = await prisma.thread.create({
      data: {
        clientId: campaign.clientId,
        campaignId: campaign.id,
        accountId: enrollment.contact.accountId,
        contactId: enrollment.contactId,
        threadStatus: ThreadStatus.AUTOMATED_ACTIVE,
        ownershipType: ThreadOwnershipType.SYSTEM
      }
    });
  }

  let outbound =
    enrollment.messages[0] ??
    (await prisma.message.findFirst({
      where: {
        sequenceEnrollmentId: enrollment.id,
        direction: "OUTBOUND"
      },
      orderBy: { createdAt: "desc" }
    }));

  if (!outbound) {
    outbound = await prisma.message.create({
      data: {
        threadId: thread.id,
        sequenceEnrollmentId: enrollment.id,
        direction: "OUTBOUND",
        messageType: "AUTOMATED",
        sendingIdentityId: enrollment.sendingIdentityId,
        subject: "Verify Step 12 Seed Message",
        bodyRendered: "Seed outbound message for Step 12 threading verification",
        status: "SENT",
        providerMessageId: `verify-step12-out-${Date.now()}`
      }
    });
  }

  const inboundPayload = {
    from: enrollment.contact.email,
    to: enrollment.sendingIdentity.fromEmail,
    subject: "Quick reply",
    text: "Please circle back next week when budget opens.",
    headers: `In-Reply-To: <${outbound.providerMessageId ?? outbound.id}>\nMessage-Id: <verify-step12-${Date.now()}@example.com>`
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
        include: {
          thread: true,
          replySlaRecord: true,
          message: true
        }
      }),
    "reply creation"
  );

  if (!reply.replySlaRecord) {
    throw new Error("Expected ReplySLARecord to be created for non-OOO reply");
  }

  if (reply.thread.threadStatus !== ThreadStatus.PAUSED_FOR_REVIEW) {
    throw new Error(`Expected thread paused for review, got ${reply.thread.threadStatus}`);
  }

  const stoppedEnrollment = await prisma.sequenceEnrollment.findUnique({
    where: { id: enrollment.id }
  });

  if (!stoppedEnrollment || stoppedEnrollment.status !== "STOPPED_ON_REPLY") {
    throw new Error(`Expected enrollment STOPPED_ON_REPLY, got ${stoppedEnrollment?.status}`);
  }

  const queue = unwrap(await req("/reply-sla/queue", { token }), "reply SLA queue");
  if (!Array.isArray(queue) || queue.length === 0) {
    throw new Error("Expected non-empty reply SLA queue");
  }

  for (let i = 0; i < queue.length - 1; i += 1) {
    const a = queue[i];
    const b = queue[i + 1];
    const rank = { URGENT: 0, HIGH: 1, NORMAL: 2 };
    const rankA = rank[a.priorityLevel ?? "NORMAL"];
    const rankB = rank[b.priorityLevel ?? "NORMAL"];
    if (rankA > rankB) {
      throw new Error("Queue is not sorted by priority");
    }
    if (rankA === rankB && new Date(a.dueAt).getTime() > new Date(b.dueAt).getTime()) {
      throw new Error("Queue is not sorted by dueAt within priority");
    }
  }

  await prisma.replySLARecord.update({
    where: { id: reply.replySlaRecord.id },
    data: {
      dueAt: new Date(Date.now() - 60_000),
      status: ReplySLARecordStatus.ACTIVE
    }
  });

  unwrap(
    await req("/reply-sla/refresh-breaches", {
      method: "POST",
      token
    }),
    "reply SLA breach refresh"
  );

  const breached = await waitFor(
    async () => {
      const record = await prisma.replySLARecord.findUnique({ where: { id: reply.replySlaRecord.id } });
      return record?.status === ReplySLARecordStatus.BREACHED ? record : null;
    },
    "reply SLA breached status"
  );

  const eventTruth = await prisma.eventLedgerEntry.findMany({
    where: {
      OR: [
        { entityType: "reply", eventType: "replies.inbound_reply_received" },
        { entityType: "reply", eventType: "replies.reply_classified" },
        { entityType: "sequence_enrollment", eventType: "sequence-enrollments.sequence_stopped_on_reply" },
        { entityType: "reply_sla", eventType: "reply-sla.reply_sla_started" },
        { entityType: "reply_sla", eventType: "reply-sla.reply_sla_breached" }
      ]
    },
    orderBy: { createdAt: "desc" },
    take: 30
  });

  const checks = {
    inbound: eventTruth.some((entry) => entry.eventType === "replies.inbound_reply_received"),
    classified: eventTruth.some((entry) => entry.eventType === "replies.reply_classified"),
    stopped: eventTruth.some((entry) => entry.eventType === "sequence-enrollments.sequence_stopped_on_reply"),
    slaStarted: eventTruth.some((entry) => entry.eventType === "reply-sla.reply_sla_started"),
    slaBreached: eventTruth.some((entry) => entry.eventType === "reply-sla.reply_sla_breached")
  };

  if (Object.values(checks).some((value) => !value)) {
    throw new Error(`Missing expected Step 12 events: ${JSON.stringify(checks)}`);
  }

  console.log("Step 12 verification script completed successfully.");
  console.log(`replyId=${reply.id}`);
  console.log(`replySlaRecordId=${breached.id}`);
}

main().catch((error) => {
  console.error("Step 12 verification failed", error);
  process.exitCode = 1;
});

