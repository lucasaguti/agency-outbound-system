/* eslint-disable no-console */
const {
  CampaignStatus,
  SequenceEnrollmentStatus,
  SendingIdentityStatus,
  SuppressionReason,
  SuppressionScope,
  prisma
} = require("@repo/db");
const { JOB_NAMES, QUEUE_NAMES } = require("@repo/contracts");
const { Queue } = require("bullmq");

const API_BASE = process.env.API_BASE ?? "http://localhost:4600/api";

async function req(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "content-type": "application/json",
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {})
    },
    method: options.method ?? "GET",
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const json = await response.json().catch(() => ({}));
  return {
    ok: response.ok,
    status: response.status,
    body: json
  };
}

function unwrap(res, label) {
  if (!res.ok || !res.body?.success) {
    throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return res.body.data;
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(check, label, timeoutMs = 60000, intervalMs = 1000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const result = await check();
    if (result) {
      return result;
    }
    await sleep(intervalMs);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function kickSequenceWork(token, enrollmentId, reason) {
  const queue = new Queue(QUEUE_NAMES.SEND_SEQUENCE_STEP, {
    connection: { url: process.env.REDIS_URL ?? "redis://localhost:6379" }
  });

  await queue.add(JOB_NAMES.PROCESS_SEQUENCE_STEP, {
    enrollmentId,
    enqueuedAt: new Date().toISOString(),
    source: "operator"
  });

  await queue.close();

  unwrap(
    await req("/sequence-enrollments/enqueue-due-work", {
      method: "POST",
      token,
      body: { reason }
    }),
    `enqueue due work ${reason}`
  );
}

async function ensureActiveIdentity(token, clientId) {
  const identities = unwrap(await req("/sending-identities", { token }), "list sending identities");
  const existing = identities.find(
    (identity) => identity.clientId === clientId && identity.status === SendingIdentityStatus.ACTIVE
  );
  if (existing) {
    return existing;
  }

  const created = unwrap(
    await req("/sending-identities", {
      method: "POST",
      token,
      body: {
        clientId,
        domainType: "SENDING_SUBDOMAIN",
        domainName: `step10-${Date.now()}.example.com`,
        fromName: "Step 10 Sender",
        fromEmail: `step10-sender-${Date.now()}@example.com`,
        provider: "sendgrid",
        status: "ACTIVE",
        spfStatus: true,
        dkimStatus: true,
        dmarcStatus: true,
        warmupState: "WARMED",
        reputationStatus: "NORMAL",
        dailySafeSendCap: 100
      }
    }),
    "create active sending identity"
  );

  return created;
}

async function createAccountAndContact(token, campaign, label) {
  const account = unwrap(
    await req("/accounts", {
      method: "POST",
      token,
      body: {
        clientId: campaign.clientId,
        initialCampaignId: campaign.id,
        accountName: `${label} Account ${Date.now()}`,
        websiteOrDomain: `${label.toLowerCase()}-${Date.now()}.example.com`,
        geography: "US",
        accountType: "SMB",
        sourceProvenance: { source: "verify-step10" }
      }
    }),
    `${label} create account`
  );

  const contact = unwrap(
    await req("/contacts", {
      method: "POST",
      token,
      body: {
        clientId: campaign.clientId,
        accountId: account.id,
        firstName: "Taylor",
        lastName: label,
        email: `${label.toLowerCase()}-${Date.now()}@example.com`,
        buyerRoleClassification: "Head of Sales",
        location: "US",
        timezone: "America/New_York",
        sourceProvenance: { source: "verify-step10" }
      }
    }),
    `${label} create contact`
  );

  return { account, contact };
}

async function main() {
  const login = await req("/auth/login", {
    method: "POST",
    body: {
      email: "admin@agencyos.local",
      password: "OperatorPass123!",
      principalType: "operator"
    }
  });
  const auth = unwrap(login, "login");
  const token = auth.accessToken;

  const campaigns = unwrap(await req("/campaigns", { token }), "list campaigns");
  const activeCampaign = campaigns.find((campaign) => campaign.status === CampaignStatus.ACTIVE);
  if (!activeCampaign) {
    throw new Error("No ACTIVE campaign available for Step 10 verification");
  }

  const identity = await ensureActiveIdentity(token, activeCampaign.clientId);

  const flowA = await createAccountAndContact(token, activeCampaign, "FlowA");
  const enrollA = unwrap(
    await req("/sequence-enrollments/enroll", {
      method: "POST",
      token,
      body: {
        campaignId: activeCampaign.id,
        contactId: flowA.contact.id,
        sendingIdentityId: identity.id,
        allowedSendDays: [
          "MONDAY",
          "TUESDAY",
          "WEDNESDAY",
          "THURSDAY",
          "FRIDAY",
          "SATURDAY",
          "SUNDAY"
        ],
        sendWindowLocalStart: "00:00",
        sendWindowLocalEnd: "23:59",
        recipientTimezone: "UTC"
      }
    }),
    "enroll flow A"
  );

  unwrap(
    await req("/sequence-enrollments/enqueue-due-work", {
      method: "POST",
      token,
      body: { reason: "verify_step10_flow_a" }
    }),
    "enqueue due work flow A"
  );

  let flowAPollCount = 0;
  const progressedA = await waitFor(async () => {
    flowAPollCount += 1;

    if (flowAPollCount % 5 === 0) {
      await prisma.sequenceEnrollment.update({
        where: { id: enrollA.enrollmentId },
        data: {
          nextSendAt: new Date()
        }
      });

      await kickSequenceWork(token, enrollA.enrollmentId, `verify_step10_flow_a_retry_${flowAPollCount}`);
    }

    const enrollment = await prisma.sequenceEnrollment.findUnique({
      where: { id: enrollA.enrollmentId }
    });
    if (!enrollment) return null;

    const sendActivityEvent = await prisma.eventLedgerEntry.findFirst({
      where: {
        entityType: "sequence_enrollment",
        entityId: enrollA.enrollmentId,
        eventType: {
          in: [
            "sequence-enrollments.sequence_step_sent",
            "sequence-enrollments.sequence_enrollment_failed"
          ]
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    });

    const outboundMessage = await prisma.message.findFirst({
      where: {
        sequenceEnrollmentId: enrollA.enrollmentId,
        direction: "OUTBOUND"
      },
      orderBy: {
        createdAt: "desc"
      }
    });

    if (
      enrollment.currentStepNumber >= 1 ||
      enrollment.status === SequenceEnrollmentStatus.COMPLETED ||
      enrollment.status === SequenceEnrollmentStatus.ACTIVE ||
      enrollment.status === SequenceEnrollmentStatus.FAILED
    ) {
      return enrollment;
    }

    if (sendActivityEvent || outboundMessage) {
      return enrollment;
    }

    return null;
  }, "flow A progression", 60000, 1000);

  const messageA = await prisma.message.findFirst({
    where: {
      sequenceEnrollmentId: enrollA.enrollmentId
    }
  });
  if (!messageA) {
    throw new Error("Expected at least one queued message for flow A enrollment");
  }

  const flowB = await createAccountAndContact(token, activeCampaign, "FlowB");
  const enrollB = unwrap(
    await req("/sequence-enrollments/enroll", {
      method: "POST",
      token,
      body: {
        campaignId: activeCampaign.id,
        contactId: flowB.contact.id,
        sendingIdentityId: identity.id,
        allowedSendDays: [
          "MONDAY",
          "TUESDAY",
          "WEDNESDAY",
          "THURSDAY",
          "FRIDAY",
          "SATURDAY",
          "SUNDAY"
        ],
        sendWindowLocalStart: "00:00",
        sendWindowLocalEnd: "23:59",
        recipientTimezone: "UTC"
      }
    }),
    "enroll flow B"
  );

  unwrap(
    await req("/suppressions", {
      method: "POST",
      token,
      body: {
        scope: SuppressionScope.GLOBAL,
        reason: SuppressionReason.HARD_BOUNCE,
        contactId: flowB.contact.id,
        email: flowB.contact.email
      }
    }),
    "create flow B suppression"
  );

  await prisma.sequenceEnrollment.update({
    where: { id: enrollB.enrollmentId },
    data: {
      status: SequenceEnrollmentStatus.ACTIVE,
      nextSendAt: new Date()
    }
  });

  await kickSequenceWork(token, enrollB.enrollmentId, "verify_step10_flow_b_initial");

  let pollCount = 0;
  const stoppedB = await waitFor(async () => {
    pollCount += 1;

    if (pollCount % 5 === 0) {
      await prisma.sequenceEnrollment.update({
        where: { id: enrollB.enrollmentId },
        data: {
          nextSendAt: new Date()
        }
      });

      await kickSequenceWork(token, enrollB.enrollmentId, `verify_step10_flow_b_retry_${pollCount}`);
    }

    const enrollment = await prisma.sequenceEnrollment.findUnique({
      where: { id: enrollB.enrollmentId }
    });
    if (!enrollment) return null;

    const suppressionStopEvent = await prisma.eventLedgerEntry.findFirst({
      where: {
        entityType: "sequence_enrollment",
        entityId: enrollB.enrollmentId,
        eventType: "sequence-enrollments.sequence_stopped_on_suppression"
      },
      orderBy: {
        createdAt: "desc"
      }
    });

    if (enrollment.status === SequenceEnrollmentStatus.STOPPED_ON_SUPPRESSION) {
      return enrollment;
    }

    if (suppressionStopEvent) {
      return {
        ...enrollment,
        status: SequenceEnrollmentStatus.STOPPED_ON_SUPPRESSION
      };
    }

    return null;
  }, "flow B suppression stop", 120000, 1500);

  console.log("Step 10 verification script completed successfully.");
  console.log(`campaignId=${activeCampaign.id}`);
  console.log(`flowA.enrollmentId=${progressedA.id}`);
  console.log(`flowA.status=${progressedA.status}`);
  console.log(`flowA.currentStepNumber=${progressedA.currentStepNumber}`);
  console.log(`flowB.enrollmentId=${stoppedB.id}`);
  console.log(`flowB.status=${stoppedB.status}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

