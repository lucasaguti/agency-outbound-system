/* eslint-disable no-console */
const {
  ClassificationSource,
  EventSource,
  HandoffQualificationStatus,
  HandoffStatus,
  MessageDirection,
  MessageStatus,
  MessageType,
  PriorityLevel,
  ReplyClassification,
  ReplySLARecordStatus,
  SequenceEnrollmentStatus,
  TakeoverStatus,
  ThreadOwnershipType,
  ThreadStatus,
  prisma
} = require("@repo/db");

const API_BASE = process.env.API_BASE ?? "http://localhost:4950/api";
const EMAIL = process.env.OPERATOR_EMAIL ?? "admin@agencyos.local";
const PASSWORD = process.env.OPERATOR_PASSWORD ?? "OperatorPass123!";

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

async function waitFor(check, label, timeoutMs = 30000, intervalMs = 1000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const result = await check();
    if (result) return result;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function ensureVerificationContext() {
  const enrollment = await prisma.sequenceEnrollment.findFirst({
    where: {},
    include: {
      campaign: true,
      contact: true,
      sendingIdentity: true
    },
    orderBy: { updatedAt: "desc" }
  });

  if (!enrollment) {
    throw new Error("No sequence enrollment found for Step 13 verification");
  }

  await prisma.sequenceEnrollment.update({
    where: { id: enrollment.id },
    data: { status: SequenceEnrollmentStatus.ACTIVE }
  });

  const identity =
    enrollment.sendingIdentity ??
    (await prisma.sendingIdentity.findFirst({
      where: { clientId: enrollment.clientId, status: "ACTIVE" },
      orderBy: { updatedAt: "desc" }
    }));

  if (!identity) {
    throw new Error("No active sending identity available for manual send verification");
  }

  if (!enrollment.sendingIdentityId) {
    await prisma.sequenceEnrollment.update({
      where: { id: enrollment.id },
      data: { sendingIdentityId: identity.id }
    });
  }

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
        threadStatus: ThreadStatus.PAUSED_FOR_REVIEW,
        ownershipType: ThreadOwnershipType.SYSTEM,
        replySlaStatus: "UNDER_SLA"
      }
    });
  }

  const inboundMessage = await prisma.message.create({
    data: {
      threadId: thread.id,
      sequenceEnrollmentId: enrollment.id,
      direction: MessageDirection.INBOUND,
      messageType: MessageType.REPLY,
      subject: "Step 13 inbound verification reply",
      bodyRendered: "Can we discuss this next week?",
      status: MessageStatus.REPLIED_TO,
      providerMessageId: `verify-step13-inbound-${Date.now()}`,
      timestamp: new Date()
    }
  });

  const reply = await prisma.reply.create({
    data: {
      threadId: thread.id,
      messageId: inboundMessage.id,
      replyClassification: ReplyClassification.POSITIVE,
      classificationSource: ClassificationSource.MANUAL,
      requiresHumanTakeover: true,
      takeoverStatus: TakeoverStatus.PENDING,
      timestamp: new Date(),
      priorityLevel: PriorityLevel.HIGH
    }
  });

  const sla = await prisma.replySLARecord.create({
    data: {
      replyId: reply.id,
      threadId: thread.id,
      campaignId: enrollment.campaignId,
      slaMinutes: 120,
      startedAt: new Date(),
      dueAt: new Date(Date.now() + 60 * 60 * 1000),
      status: ReplySLARecordStatus.ACTIVE
    }
  });

  await prisma.thread.update({
    where: { id: thread.id },
    data: {
      threadStatus: ThreadStatus.PAUSED_FOR_REVIEW,
      ownershipType: ThreadOwnershipType.SYSTEM,
      replySlaStatus: "UNDER_SLA"
    }
  });

  return { enrollmentId: enrollment.id, threadId: thread.id, replyId: reply.id, slaId: sla.id };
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
  const context = await ensureVerificationContext();

  const queue = unwrap(await req("/threads/queue", { token }), "threads queue");
  if (!Array.isArray(queue) || queue.length === 0) {
    throw new Error("Expected non-empty /threads/queue response");
  }

  const queueItem = queue.find((item) => item.threadId === context.threadId);
  if (!queueItem) {
    throw new Error(`Expected verification thread ${context.threadId} to appear in queue`);
  }

  const threadBefore = unwrap(await req(`/threads/${context.threadId}`, { token }), "thread detail before takeover");
  if (!threadBefore || threadBefore.id !== context.threadId) {
    throw new Error("Thread detail lookup failed before takeover");
  }

  unwrap(
    await req(`/threads/${context.threadId}/takeover`, {
      method: "POST",
      token
    }),
    "thread takeover"
  );

  const threadAfterTakeover = await waitFor(
    async () => prisma.thread.findUnique({ where: { id: context.threadId } }),
    "thread after takeover"
  );

  if (threadAfterTakeover.threadStatus !== ThreadStatus.HUMAN_OWNED) {
    throw new Error(`Expected HUMAN_OWNED after takeover, got ${threadAfterTakeover.threadStatus}`);
  }

  if (threadAfterTakeover.ownershipType !== ThreadOwnershipType.OPERATOR) {
    throw new Error(`Expected OPERATOR ownership after takeover, got ${threadAfterTakeover.ownershipType}`);
  }

  const manualSend = unwrap(
    await req("/messages/manual-send", {
      method: "POST",
      token,
      body: {
        threadId: context.threadId,
        subject: "Re: Step 13 verification",
        body: "Thanks for the reply — sharing times for next week.",
        toEmailOverride: `verify-step13-${Date.now()}@example.com`
      }
    }),
    "manual send"
  );

  const outbound = await waitFor(
    async () => prisma.message.findUnique({ where: { id: manualSend.messageId } }),
    "manual outbound message"
  );

  if (!outbound || outbound.messageType !== MessageType.MANUAL) {
    throw new Error("Expected MANUAL outbound message to be persisted");
  }

  if (outbound.direction !== MessageDirection.OUTBOUND) {
    throw new Error(`Expected OUTBOUND direction for manual message, got ${outbound.direction}`);
  }

  if (![MessageStatus.SENT, MessageStatus.FAILED].includes(outbound.status)) {
    throw new Error(`Unexpected manual message status: ${outbound.status}`);
  }

  const threadAfterManualSend = await prisma.thread.findUnique({ where: { id: context.threadId } });
  if (threadAfterManualSend.threadStatus !== ThreadStatus.AWAITING_PROSPECT_REPLY) {
    throw new Error(
      `Expected AWAITING_PROSPECT_REPLY after manual send, got ${threadAfterManualSend.threadStatus}`
    );
  }

  const slaAfterManualSend = await prisma.replySLARecord.findUnique({ where: { id: context.slaId } });
  if (slaAfterManualSend.status !== ReplySLARecordStatus.RESPONDED_IN_TIME) {
    throw new Error(
      `Expected reply SLA RESPONDED_IN_TIME after manual send, got ${slaAfterManualSend.status}`
    );
  }

  const createdHandoff = unwrap(
    await req("/handoffs", {
      method: "POST",
      token,
      body: {
        threadId: context.threadId,
        handoffType: "INTRO_CALL",
        sourceReplyId: context.replyId,
        notes: "Step 13 verification handoff",
        qualificationStatus: HandoffQualificationStatus.PENDING_REVIEW,
        clientVisibleFlag: true
      }
    }),
    "create handoff"
  );

  unwrap(
    await req(`/handoffs/${createdHandoff.id}`, {
      method: "PATCH",
      token,
      body: {
        status: HandoffStatus.SCHEDULED,
        scheduledAt: new Date().toISOString(),
        notes: "Scheduled for next week"
      }
    }),
    "update handoff scheduled"
  );

  unwrap(
    await req(`/handoffs/${createdHandoff.id}`, {
      method: "PATCH",
      token,
      body: {
        status: HandoffStatus.HELD,
        heldAt: new Date().toISOString(),
        qualificationStatus: HandoffQualificationStatus.QUALIFIED,
        notes: "Call held successfully"
      }
    }),
    "update handoff held"
  );

  const handoffsForThread = unwrap(
    await req(`/handoffs/thread/${context.threadId}`, { token }),
    "list handoffs for thread"
  );

  if (!Array.isArray(handoffsForThread) || handoffsForThread.length === 0) {
    throw new Error("Expected non-empty handoff list for thread");
  }

  const latestHandoff = await prisma.handoff.findUnique({ where: { id: createdHandoff.id } });
  if (!latestHandoff || latestHandoff.status !== HandoffStatus.HELD) {
    throw new Error(`Expected handoff HELD, got ${latestHandoff?.status}`);
  }

  const threadAfterHandoff = await prisma.thread.findUnique({ where: { id: context.threadId } });
  if (threadAfterHandoff.threadStatus !== ThreadStatus.HANDOFF_HELD) {
    throw new Error(`Expected thread HANDOFF_HELD, got ${threadAfterHandoff.threadStatus}`);
  }

  const events = await prisma.eventLedgerEntry.findMany({
    where: {
      OR: [
        { entityType: "thread", entityId: context.threadId, eventType: "threads.thread_taken_over" },
        { entityType: "message", entityId: manualSend.messageId, eventType: "messages.manual_reply_sent" },
        { entityType: "handoff", entityId: createdHandoff.id, eventType: "handoffs.handoff_created" },
        { entityType: "handoff", entityId: createdHandoff.id, eventType: "handoffs.handoff_scheduled" },
        { entityType: "handoff", entityId: createdHandoff.id, eventType: "handoffs.handoff_held" }
      ]
    },
    orderBy: { createdAt: "desc" },
    take: 20
  });

  const checks = {
    takeover: events.some((event) => event.eventType === "threads.thread_taken_over"),
    manualSent: events.some((event) => event.eventType === "messages.manual_reply_sent"),
    handoffCreated: events.some((event) => event.eventType === "handoffs.handoff_created"),
    handoffScheduled: events.some((event) => event.eventType === "handoffs.handoff_scheduled"),
    handoffHeld: events.some((event) => event.eventType === "handoffs.handoff_held")
  };

  if (Object.values(checks).some((ok) => !ok)) {
    throw new Error(`Missing expected Step 13 events: ${JSON.stringify(checks)}`);
  }

  console.log("Step 13 verification script completed successfully.");
  console.log(`threadId=${context.threadId}`);
  console.log(`replyId=${context.replyId}`);
  console.log(`manualMessageId=${manualSend.messageId}`);
  console.log(`handoffId=${createdHandoff.id}`);
}

main()
  .catch((error) => {
    console.error("Step 13 verification failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

