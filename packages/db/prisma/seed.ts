import "dotenv/config";
import { hashSync } from "bcryptjs";
import {
  ClientStatus,
  ClientUserRole,
  ClientUserStatus,
  OperatorRole,
  OperatorStatus,
  PlaybookStatus,
  PlaybookVersionStatus,
  PrismaClient,
  SequencePresetStatus,
} from "../src/generated/client";
import { PrismaPg } from "@prisma/adapter-pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to run Prisma seed");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

const OPERATOR_PASSWORD = "OperatorPass123!";
const CLIENT_PASSWORD = "ClientPass123!";

const PLAYBOOKS = [
  {
    slug: "agency-v1",
    name: "Agency Outbound V1",
    industryName: "agency",
    defaultHandoffType: "DISCOVERY_CALL",
    description: "Baseline outbound playbook for agency operators.",
    versionLabel: "v1.0.0",
    sequencePresetName: "Agency Starter Sequence",
    sequenceSteps: [
      { stepNumber: 1, delayDays: 0, templateType: "FIRST_TOUCH" },
      { stepNumber: 2, delayDays: 2, templateType: "FOLLOW_UP_1" },
      { stepNumber: 3, delayDays: 5, templateType: "FOLLOW_UP_2" },
      { stepNumber: 4, delayDays: 9, templateType: "BREAKUP" },
    ],
    benchmarkProfileName: "Agency Baseline Benchmark",
    benchmark: {
      replyRateLow: 0.02,
      replyRateHigh: 0.07,
      positiveReplyRateLow: 0.005,
      positiveReplyRateHigh: 0.02,
      qualifiedReplyRateLow: 0.003,
      qualifiedReplyRateHigh: 0.012,
      expectedHandoffRateLow: 0.002,
      expectedHandoffRateHigh: 0.01,
      expectedDaysToSignal: 14,
      notes: "Deterministic launch baseline for agency playbook.",
    },
  },
  {
    slug: "pest-v1",
    name: "Pest Services Outbound V1",
    industryName: "pest",
    defaultHandoffType: "INSPECTION_BOOKING",
    description: "Baseline outbound playbook for pest control offers.",
    versionLabel: "v1.0.0",
    sequencePresetName: "Pest Starter Sequence",
    sequenceSteps: [
      { stepNumber: 1, delayDays: 0, templateType: "FIRST_TOUCH" },
      { stepNumber: 2, delayDays: 3, templateType: "FOLLOW_UP_1" },
      { stepNumber: 3, delayDays: 7, templateType: "FOLLOW_UP_2" },
      { stepNumber: 4, delayDays: 11, templateType: "BREAKUP" },
    ],
    benchmarkProfileName: "Pest Baseline Benchmark",
    benchmark: {
      replyRateLow: 0.018,
      replyRateHigh: 0.06,
      positiveReplyRateLow: 0.004,
      positiveReplyRateHigh: 0.018,
      qualifiedReplyRateLow: 0.002,
      qualifiedReplyRateHigh: 0.01,
      expectedHandoffRateLow: 0.0015,
      expectedHandoffRateHigh: 0.008,
      expectedDaysToSignal: 16,
      notes: "Deterministic launch baseline for pest playbook.",
    },
  },
] as const;

async function seedPlaybookBundle(bundle: (typeof PLAYBOOKS)[number]) {
  const playbook = await prisma.industryPlaybook.upsert({
    where: { slug: bundle.slug },
    update: {
      name: bundle.name,
      industryName: bundle.industryName,
      status: PlaybookStatus.ACTIVE,
      defaultHandoffType: bundle.defaultHandoffType,
      description: bundle.description,
    },
    create: {
      slug: bundle.slug,
      name: bundle.name,
      industryName: bundle.industryName,
      status: PlaybookStatus.ACTIVE,
      defaultHandoffType: bundle.defaultHandoffType,
      description: bundle.description,
    },
  });

  const sequencePreset = await prisma.sequencePreset.upsert({
    where: {
      playbookId_name: {
        playbookId: playbook.id,
        name: bundle.sequencePresetName,
      },
    },
    update: {
      status: SequencePresetStatus.APPROVED,
      stepCount: bundle.sequenceSteps.length,
      stepDefinitions: bundle.sequenceSteps,
    },
    create: {
      playbookId: playbook.id,
      name: bundle.sequencePresetName,
      status: SequencePresetStatus.APPROVED,
      stepCount: bundle.sequenceSteps.length,
      stepDefinitions: bundle.sequenceSteps,
    },
  });

  const benchmarkProfile = await prisma.industryBenchmarkProfile.upsert({
    where: {
      playbookId_name: {
        playbookId: playbook.id,
        name: bundle.benchmarkProfileName,
      },
    },
    update: bundle.benchmark,
    create: {
      playbookId: playbook.id,
      name: bundle.benchmarkProfileName,
      ...bundle.benchmark,
    },
  });

  await prisma.playbookVersion.upsert({
    where: {
      playbookId_versionLabel: {
        playbookId: playbook.id,
        versionLabel: bundle.versionLabel,
      },
    },
    update: {
      status: PlaybookVersionStatus.APPROVED,
      handoffType: bundle.defaultHandoffType,
      defaultSequencePresetId: sequencePreset.id,
      benchmarkProfileId: benchmarkProfile.id,
    },
    create: {
      playbookId: playbook.id,
      versionLabel: bundle.versionLabel,
      status: PlaybookVersionStatus.APPROVED,
      handoffType: bundle.defaultHandoffType,
      defaultSequencePresetId: sequencePreset.id,
      benchmarkProfileId: benchmarkProfile.id,
    },
  });
}

async function main() {
  for (const playbook of PLAYBOOKS) {
    await seedPlaybookBundle(playbook);
  }

  const agencyClient = await prisma.client.upsert({
    where: { id: "seed-client-agency" },
    update: {
      legalName: "Agency Outbound Client LLC",
      displayName: "Agency Outbound Client",
      status: ClientStatus.ACTIVE,
      primaryContactName: "Client Owner",
      primaryContactEmail: "owner@client.agencyos.local"
    },
    create: {
      id: "seed-client-agency",
      legalName: "Agency Outbound Client LLC",
      displayName: "Agency Outbound Client",
      status: ClientStatus.ACTIVE,
      primaryContactName: "Client Owner",
      primaryContactEmail: "owner@client.agencyos.local"
    }
  });

  const pestClient = await prisma.client.upsert({
    where: { id: "seed-client-pest" },
    update: {
      legalName: "Pilot Pest Services LLC",
      displayName: "Pilot Pest Services",
      status: ClientStatus.ACTIVE,
      primaryContactName: "Pest Owner",
      primaryContactEmail: "owner@client.pest.local"
    },
    create: {
      id: "seed-client-pest",
      legalName: "Pilot Pest Services LLC",
      displayName: "Pilot Pest Services",
      status: ClientStatus.ACTIVE,
      primaryContactName: "Pest Owner",
      primaryContactEmail: "owner@client.pest.local"
    }
  });

  await prisma.operatorUser.upsert({
    where: { email: "admin@agencyos.local" },
    update: {
      name: "Launch Admin",
      passwordHash: hashSync(OPERATOR_PASSWORD, 10),
      role: OperatorRole.ADMIN,
      status: OperatorStatus.ACTIVE
    },
    create: {
      name: "Launch Admin",
      email: "admin@agencyos.local",
      passwordHash: hashSync(OPERATOR_PASSWORD, 10),
      role: OperatorRole.ADMIN,
      status: OperatorStatus.ACTIVE
    }
  });

  await prisma.operatorUser.upsert({
    where: { email: "operator@agencyos.local" },
    update: {
      name: "Pilot Operator",
      passwordHash: hashSync(OPERATOR_PASSWORD, 10),
      role: OperatorRole.OPERATOR,
      status: OperatorStatus.ACTIVE
    },
    create: {
      name: "Pilot Operator",
      email: "operator@agencyos.local",
      passwordHash: hashSync(OPERATOR_PASSWORD, 10),
      role: OperatorRole.OPERATOR,
      status: OperatorStatus.ACTIVE
    }
  });

  await prisma.clientUser.upsert({
    where: { email: "client-user@agencyos.local" },
    update: {
      clientId: agencyClient.id,
      name: "Launch Client User",
      passwordHash: hashSync(CLIENT_PASSWORD, 10),
      role: ClientUserRole.MANAGER,
      status: ClientUserStatus.ACTIVE
    },
    create: {
      clientId: agencyClient.id,
      name: "Launch Client User",
      email: "client-user@agencyos.local",
      passwordHash: hashSync(CLIENT_PASSWORD, 10),
      role: ClientUserRole.MANAGER,
      status: ClientUserStatus.ACTIVE
    }
  });

  await prisma.clientUser.upsert({
    where: { email: "client-user@pest.local" },
    update: {
      clientId: pestClient.id,
      name: "Pest Client User",
      passwordHash: hashSync(CLIENT_PASSWORD, 10),
      role: ClientUserRole.MANAGER,
      status: ClientUserStatus.ACTIVE
    },
    create: {
      clientId: pestClient.id,
      name: "Pest Client User",
      email: "client-user@pest.local",
      passwordHash: hashSync(CLIENT_PASSWORD, 10),
      role: ClientUserRole.MANAGER,
      status: ClientUserStatus.ACTIVE
    }
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
