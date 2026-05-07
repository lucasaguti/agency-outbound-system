import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import {
  GeographyMode,
  OfferStatus,
  PlaybookStatus,
  Prisma,
  SequencePresetStatus,
  SendingIdentityDomainType,
  SendingIdentityStatus,
  TemplateStatus,
  TemplateType
} from "@repo/db";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import {
  UpsertGeographicCoverageDto,
  UpsertOfferDto,
  UpsertPlaybookDto,
  UpsertSendingIdentityDto,
  UpsertTemplateDto
} from "../dto/catalog.dto";
import { UpsertSequencePresetDto } from "../dto/sequence.dto";

@Injectable()
export class CampaignSubstrateCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  private asString(value: unknown): string | undefined {
    return typeof value === "string" ? value : undefined;
  }

  listPlaybooks() {
    return this.prisma.client.industryPlaybook.findMany({ orderBy: { createdAt: "desc" } });
  }

  async getPlaybook(id: string) {
    const row = await this.prisma.client.industryPlaybook.findUnique({ where: { id } });
    if (!row) throw new NotFoundException("Playbook not found");
    return row;
  }

  createPlaybook(dto: UpsertPlaybookDto) {
    return this.prisma.client.industryPlaybook.create({
      data: {
        name: dto.name,
        slug: this.slugify(dto.name),
        industryName: dto.name,
        defaultHandoffType: "STANDARD",
        description: dto.description ?? null,
        status: dto.isActive === false ? PlaybookStatus.ARCHIVED : PlaybookStatus.ACTIVE
      }
    });
  }

  updatePlaybook(id: string, dto: UpsertPlaybookDto) {
    return this.prisma.client.industryPlaybook.update({
      where: { id },
      data: {
        name: dto.name,
        industryName: dto.name,
        description: dto.description ?? null,
        status: dto.isActive === false ? PlaybookStatus.ARCHIVED : PlaybookStatus.ACTIVE
      }
    });
  }

  listOffers() {
    return this.prisma.client.offerProfile.findMany({ orderBy: { createdAt: "desc" } });
  }

  async getOffer(id: string) {
    const row = await this.prisma.client.offerProfile.findUnique({ where: { id } });
    if (!row) throw new NotFoundException("Offer not found");
    return row;
  }

  async createOffer(dto: UpsertOfferDto) {
    const playbook = await this.prisma.client.industryPlaybook.findFirst({ orderBy: { createdAt: "asc" } });
    const client = await this.prisma.client.client.findFirst({ orderBy: { createdAt: "asc" } });
    if (!playbook || !client) throw new NotFoundException("Missing required Playbook/Client seed data");
    return this.prisma.client.offerProfile.create({
      data: {
        clientId: this.asString(client.id) ?? "",
        playbookId: this.asString(playbook.id) ?? "",
        offerName: dto.name,
        status: dto.isActive === false ? OfferStatus.ARCHIVED : OfferStatus.APPROVED,
        offerType: "OUTCOME_BASED",
        targetOutcome: dto.description ?? dto.name,
        mechanism: "TBD",
        differentiator: "TBD",
        primaryCta: "Book a call",
        primaryValueProposition: dto.description ?? dto.name
      }
    });
  }

  updateOffer(id: string, dto: UpsertOfferDto) {
    return this.prisma.client.offerProfile.update({
      where: { id },
      data: {
        offerName: dto.name,
        status: dto.isActive === false ? OfferStatus.ARCHIVED : OfferStatus.APPROVED,
        targetOutcome: dto.description ?? dto.name,
        primaryValueProposition: dto.description ?? dto.name
      }
    });
  }

  listSequencePresets() {
    return this.prisma.client.sequencePreset.findMany({ include: { steps: true }, orderBy: { createdAt: "desc" } });
  }

  async getSequencePreset(id: string) {
    const row = await this.prisma.client.sequencePreset.findUnique({ where: { id }, include: { steps: true } });
    if (!row) throw new NotFoundException("Sequence preset not found");
    return row;
  }

  async createSequencePreset(dto: UpsertSequencePresetDto) {
    const playbook = await this.prisma.client.industryPlaybook.findFirst({ orderBy: { createdAt: "asc" } });
    if (!playbook) throw new NotFoundException("Missing required Playbook seed data");
    return this.prisma.client.sequencePreset.create({
      data: {
        playbookId: this.asString(playbook.id) ?? "",
        name: dto.name,
        status: dto.isActive === false ? SequencePresetStatus.ARCHIVED : SequencePresetStatus.APPROVED,
        stepCount: dto.steps.length,
        stepDefinitions: dto.steps as unknown as Prisma.InputJsonValue,
        steps: {
          create: dto.steps.map((step) => ({
            stepNumber: step.stepNumber,
            name: step.name,
            waitDaysAfterPrevious: step.waitDaysAfterPrevious,
            templateRecommendationNotes: step.templateRecommendationNotes,
            isActive: step.isActive ?? true
          }))
        }
      },
      include: { steps: true }
    });
  }

  async updateSequencePreset(id: string, dto: UpsertSequencePresetDto) {
    await this.getSequencePreset(id);
    return this.prisma.client.$transaction(async (tx) => {
      await tx.sequencePresetStep.deleteMany({ where: { sequencePresetId: id } });
      return tx.sequencePreset.update({
        where: { id },
        data: {
          name: dto.name,
          status: dto.isActive === false ? SequencePresetStatus.ARCHIVED : SequencePresetStatus.APPROVED,
          stepCount: dto.steps.length,
          stepDefinitions: dto.steps as unknown as Prisma.InputJsonValue,
          steps: {
            create: dto.steps.map((step) => ({
              stepNumber: step.stepNumber,
              name: step.name,
              waitDaysAfterPrevious: step.waitDaysAfterPrevious,
              templateRecommendationNotes: step.templateRecommendationNotes,
              isActive: step.isActive ?? true
            }))
          }
        },
        include: { steps: true }
      });
    });
  }

  async createSequencePresetStep(sequencePresetId: string, dto: UpsertSequencePresetDto["steps"][number]) {
    await this.getSequencePreset(sequencePresetId);
    return this.prisma.client.sequencePresetStep.create({
      data: {
        sequencePresetId,
        stepNumber: dto.stepNumber,
        name: dto.name,
        waitDaysAfterPrevious: dto.waitDaysAfterPrevious,
        templateRecommendationNotes: dto.templateRecommendationNotes,
        isActive: dto.isActive ?? true
      }
    });
  }

  updateSequencePresetStep(sequencePresetId: string, stepId: string, dto: UpsertSequencePresetDto["steps"][number]) {
    return this.prisma.client.sequencePresetStep.update({
      where: { id: stepId, sequencePresetId },
      data: {
        stepNumber: dto.stepNumber,
        name: dto.name,
        waitDaysAfterPrevious: dto.waitDaysAfterPrevious,
        templateRecommendationNotes: dto.templateRecommendationNotes,
        isActive: dto.isActive ?? true
      }
    });
  }

  deleteSequencePresetStep(sequencePresetId: string, stepId: string) {
    return this.prisma.client.sequencePresetStep.delete({ where: { id: stepId, sequencePresetId } });
  }

  listTemplates() {
    return this.prisma.client.template.findMany({ orderBy: { createdAt: "desc" } });
  }

  async getTemplate(id: string) {
    const row = await this.prisma.client.template.findUnique({ where: { id } });
    if (!row) throw new NotFoundException("Template not found");
    return row;
  }

  async createTemplate(dto: UpsertTemplateDto) {
    const playbook = await this.prisma.client.industryPlaybook.findFirst({ orderBy: { createdAt: "asc" } });
    if (!playbook) throw new NotFoundException("Missing required Playbook seed data");
    return this.prisma.client.template.create({
      data: {
        playbookId: this.asString(playbook.id) ?? "",
        templateName: dto.name,
        templateType: TemplateType.FIRST_TOUCH,
        status: dto.isActive === false ? TemplateStatus.ARCHIVED : TemplateStatus.APPROVED,
        subjectFramework: dto.subjectTemplate,
        bodyFramework: dto.bodyTemplate,
        channel: dto.channel ?? "EMAIL"
      }
    });
  }

  updateTemplate(id: string, dto: UpsertTemplateDto) {
    return this.prisma.client.template.update({
      where: { id },
      data: {
        templateName: dto.name,
        status: dto.isActive === false ? TemplateStatus.ARCHIVED : TemplateStatus.APPROVED,
        subjectFramework: dto.subjectTemplate,
        bodyFramework: dto.bodyTemplate,
        channel: dto.channel ?? "EMAIL"
      }
    });
  }

  listGeographicCoverages() {
    return this.prisma.client.geographicCoverage.findMany({ include: { rules: true }, orderBy: { createdAt: "desc" } });
  }

  async getGeographicCoverage(id: string) {
    const row = await this.prisma.client.geographicCoverage.findUnique({ where: { id }, include: { rules: true } });
    if (!row) throw new NotFoundException("Geographic coverage not found");
    return row;
  }

  createGeographicCoverage(dto: UpsertGeographicCoverageDto) {
    return this.prisma.client.geographicCoverage.create({
      data: {
        name: dto.name,
        mode: dto.mode,
        description: dto.description ?? null,
        isActive: dto.isActive ?? true
      }
    });
  }

  updateGeographicCoverage(id: string, dto: UpsertGeographicCoverageDto) {
    return this.prisma.client.geographicCoverage.update({
      where: { id },
      data: {
        name: dto.name,
        mode: dto.mode,
        description: dto.description ?? null,
        isActive: dto.isActive ?? true
      }
    });
  }

  async createGeographicCoverageRule(
    geographicCoverageId: string,
    dto: { countryCode?: string; region?: string; city?: string; postalPrefix?: string; orderIndex: number }
  ) {
    const coverage = await this.getGeographicCoverage(geographicCoverageId);
    if (coverage.mode === GeographyMode.NO_PREFERENCE) {
      throw new BadRequestException("Rules not allowed for NO_PREFERENCE coverage");
    }
    if (!dto.countryCode && !dto.region && !dto.city && !dto.postalPrefix) {
      throw new BadRequestException("At least one location field is required");
    }
    return this.prisma.client.geographicCoverageRule.create({ data: { geographicCoverageId, ...dto } });
  }

  updateGeographicCoverageRule(
    geographicCoverageId: string,
    ruleId: string,
    dto: { countryCode?: string; region?: string; city?: string; postalPrefix?: string; orderIndex: number }
  ) {
    return this.prisma.client.geographicCoverageRule.update({
      where: { id: ruleId, geographicCoverageId },
      data: dto
    });
  }

  deleteGeographicCoverageRule(geographicCoverageId: string, ruleId: string) {
    return this.prisma.client.geographicCoverageRule.delete({ where: { id: ruleId, geographicCoverageId } });
  }

  listSendingIdentities() {
    return this.prisma.client.sendingIdentity.findMany({ orderBy: { createdAt: "desc" } });
  }

  async getSendingIdentity(id: string) {
    const row = await this.prisma.client.sendingIdentity.findUnique({ where: { id } });
    if (!row) throw new NotFoundException("Sending identity not found");
    return row;
  }

  async createSendingIdentity(dto: UpsertSendingIdentityDto) {
    const client = await this.prisma.client.client.findFirst({ orderBy: { createdAt: "asc" } });
    if (!client) throw new NotFoundException("Missing required Client seed data");
    const clientId = this.asString(client.id) ?? "";
    if (dto.isDefault) {
      await this.prisma.client.sendingIdentity.updateMany({
        where: { clientId, complaintThreshold: 1 },
        data: { complaintThreshold: 0 }
      });
    }
    return this.prisma.client.sendingIdentity.create({
      data: {
        clientId,
        domainType: SendingIdentityDomainType.SENDING_SUBDOMAIN,
        domainName: dto.fromEmail.split("@")[1] ?? "example.com",
        fromName: dto.fromName,
        fromEmail: dto.fromEmail,
        provider: "SENDGRID",
        status: dto.status ?? SendingIdentityStatus.ACTIVE,
        complaintThreshold: dto.isDefault ? 1 : 0,
        unsubscribeMode: dto.label,
        dailySafeSendCap: dto.isVerified ? 1 : 0
      }
    });
  }

  async updateSendingIdentity(id: string, dto: UpsertSendingIdentityDto) {
    const current = await this.getSendingIdentity(id);
    const currentClientId = this.asString(current.clientId) ?? "";
    if (dto.isDefault) {
      await this.prisma.client.sendingIdentity.updateMany({
        where: { clientId: currentClientId, complaintThreshold: 1, id: { not: id } },
        data: { complaintThreshold: 0 }
      });
    }
    return this.prisma.client.sendingIdentity.update({
      where: { id },
      data: {
        fromName: dto.fromName,
        fromEmail: dto.fromEmail,
        status: dto.status,
        complaintThreshold: dto.isDefault === undefined ? undefined : dto.isDefault ? 1 : 0,
        dailySafeSendCap: dto.isVerified === undefined ? undefined : dto.isVerified ? 1 : 0,
        unsubscribeMode: dto.label
      }
    });
  }

  private slugify(value: string) {
    return value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);
  }
}

