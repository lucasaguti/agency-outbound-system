/* eslint-disable no-console */
const crypto = require("node:crypto");
const fs = require("node:fs");
const { prisma, CampaignStatus, MessageStatus, SequenceEnrollmentStatus } = require("@repo/db");

const API_BASE = process.env.API_BASE ?? "http://localhost:4800/api";
const EMAIL = process.env.OPERATOR_EMAIL ?? "admin@agencyos.local";
const PASSWORD = process.env.OPERATOR_PASSWORD ?? "OperatorPass123!";
const WEBHOOK_PRIVATE_KEY =
  process.env.SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY ??
  (process.env.SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY_FILE
    ? fs.readFileSync(process.env.SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY_FILE, "utf8")
    : undefined);

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required");
}

if (!WEBHOOK_PRIVATE_KEY) {
  throw new Error("SENDGRID_EVENT_WEBHOOK_SIGNING_PRIVATE_KEY is required for webhook signature verification");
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

async function main() {
  const login = unwrap(
    await req("/auth/login", {
      method: "POST",
      body: { email: EMAIL, password: PASSWORD, principalType: "operator" }
    }),
    "operator login"
  );

  const token = login.accessToken;

  const campaign = await prisma.campaign.findFirst({
    where: { status: CampaignStatus.ACTIVE },
    orderBy: { createdAt: "desc" }
  });
  if (!campaign) {
    throw new Error("No ACTIVE campaign found for Step 11 verification");
  }

  const enrollment = await prisma.sequenceEnrollment.findFirst({
    where: { campaignId: campaign.id },
    include: {
      contact: true,
      sendingIdentity: true
    },
    orderBy: { createdAt: "desc" }
  });

  const activeEnrollment = await prisma.sequenceEnrollment.findFirst({
    where: {
      campaignId: campaign.id,
      status: SequenceEnrollmentStatus.ACTIVE
    },
    include: {
      contact: true,
      sendingIdentity: true
    },
    orderBy: { createdAt: "desc" }
  });

  const enrollmentForSend = activeEnrollment ?? enrollment;

  if (!enrollmentForSend) {
    throw new Error("No sequence enrollment found for active campaign");
  }

  if (enrollmentForSend.sendingIdentityId) {
    await prisma.sendingIdentity.update({
      where: { id: enrollmentForSend.sendingIdentityId },
      data: {
        complaintThreshold: 0
      }
    });
  }

  await req("/sequence-enrollments/enqueue-due-work", {
    method: "POST",
    token,
    body: {
      reason: "verify_step11"
    }
  });

  const message = await waitFor(
    async () =>
      prisma.message.findFirst({
        where: {
          sequenceEnrollmentId: enrollmentForSend.id,
          direction: "OUTBOUND"
        },
        orderBy: { createdAt: "desc" }
      }),
    "outbound message creation"
  );

  const deliveredEvent = {
    event: "delivered",
    email: enrollmentForSend.contact.email,
    timestamp: Math.floor(Date.now() / 1000),
    custom_args: {
      messageId: message.id,
      campaignId: campaign.id,
      clientId: campaign.clientId,
      threadId: message.threadId,
      enrollmentId: enrollmentForSend.id,
      contactId: enrollmentForSend.contactId
    }
  };

  unwrap(await postSignedWebhook([deliveredEvent]), "delivered webhook post");

  await waitFor(
    async () => {
      const next = await prisma.message.findUnique({ where: { id: message.id } });
      return next?.status === MessageStatus.DELIVERED ? next : null;
    },
    "message delivered status"
  );

  const complaintEvent = {
    event: "spamreport",
    email: enrollmentForSend.contact.email,
    reason: "verify-step11-complaint",
    timestamp: Math.floor(Date.now() / 1000),
    custom_args: {
      messageId: message.id,
      campaignId: campaign.id,
      clientId: campaign.clientId,
      threadId: message.threadId,
      enrollmentId: enrollmentForSend.id,
      contactId: enrollmentForSend.contactId
    }
  };

  unwrap(await postSignedWebhook([complaintEvent]), "complaint webhook post");

  await waitFor(
    async () => {
      const nextCampaign = await prisma.campaign.findUnique({ where: { id: campaign.id } });
      return nextCampaign?.status === CampaignStatus.PAUSED ? nextCampaign : null;
    },
    "campaign auto pause after complaint"
  );

  const eventTruth = await prisma.eventLedgerEntry.findMany({
    where: {
      OR: [
        { entityType: "message", eventType: "messages.email_delivered" },
        { entityType: "message", eventType: "messages.email_complaint_received" },
        { entityType: "campaign", eventType: "campaigns.campaign_auto_paused" }
      ]
    },
    orderBy: { createdAt: "desc" },
    take: 10
  });

  const hasDelivered = eventTruth.some((entry) => entry.eventType === "messages.email_delivered");
  const hasComplaint = eventTruth.some((entry) => entry.eventType === "messages.email_complaint_received");
  const hasAutoPaused = eventTruth.some((entry) => entry.eventType === "campaigns.campaign_auto_paused");

  if (!hasDelivered || !hasComplaint || !hasAutoPaused) {
    throw new Error(
      `Missing expected event ledger truth. delivered=${hasDelivered} complaint=${hasComplaint} autoPaused=${hasAutoPaused}`
    );
  }

  console.log("Step 11 verification script completed successfully.");
  console.log(`messageId=${message.id}`);
  console.log(`campaignId=${campaign.id}`);
}

main().catch((error) => {
  console.error("Step 11 verification failed", error);
  process.exitCode = 1;
});

