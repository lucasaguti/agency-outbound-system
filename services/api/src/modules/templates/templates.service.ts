import { Injectable, NotFoundException } from "@nestjs/common";
import { TemplateStatus, prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CreateTemplateDto } from "./dto/create-template.dto";

@Injectable()
export class TemplatesService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listTemplates() {
    return prisma.template.findMany({
      orderBy: [{ createdAt: "desc" }]
    });
  }

  async getTemplate(templateId: string) {
    const template = await prisma.template.findUnique({ where: { id: templateId } });
    if (!template) {
      throw new NotFoundException("Template not found");
    }
    return template;
  }

  async createTemplate(dto: CreateTemplateDto, context: TenantRequestContext) {
    const created = await prisma.template.create({
      data: {
        playbookId: dto.playbookId,
        templateName: dto.templateName,
        templateType: dto.templateType,
        status: dto.status ?? TemplateStatus.DRAFT,
        subjectFramework: dto.subjectFramework,
        bodyFramework: dto.bodyFramework,
        usageNotes: dto.usageNotes,
        maxIdeasAllowed: dto.maxIdeasAllowed,
        personalizationModeSupported: dto.personalizationModeSupported
      }
    });

    await this.writeTemplateEvent(created.id, "template_created", context, {
      status: created.status,
      templateType: created.templateType
    });

    return created;
  }

  async updateTemplate(
    templateId: string,
    dto: Partial<CreateTemplateDto>,
    context: TenantRequestContext
  ) {
    const existing = await prisma.template.findUnique({ where: { id: templateId } });
    if (!existing) {
      throw new NotFoundException("Template not found");
    }

    const updated = await prisma.template.update({
      where: { id: templateId },
      data: {
        templateName: dto.templateName,
        templateType: dto.templateType,
        status: dto.status,
        subjectFramework: dto.subjectFramework,
        bodyFramework: dto.bodyFramework,
        usageNotes: dto.usageNotes,
        maxIdeasAllowed: dto.maxIdeasAllowed,
        personalizationModeSupported: dto.personalizationModeSupported
      }
    });

    await this.writeTemplateEvent(updated.id, "template_updated", context, {
      status: updated.status
    });

    return updated;
  }

  async approveTemplate(templateId: string, context: TenantRequestContext) {
    const updated = await prisma.template.update({
      where: { id: templateId },
      data: { status: TemplateStatus.APPROVED }
    });

    await this.writeTemplateEvent(updated.id, "template_approved", context, {
      status: updated.status
    });

    return updated;
  }

  async archiveTemplate(templateId: string, context: TenantRequestContext) {
    const updated = await prisma.template.update({
      where: { id: templateId },
      data: { status: TemplateStatus.ARCHIVED }
    });

    await this.writeTemplateEvent(updated.id, "template_archived", context, {
      status: updated.status
    });

    return updated;
  }

  async deleteTemplate(templateId: string, context: TenantRequestContext) {
    const existing = await prisma.template.findUnique({ where: { id: templateId } });
    if (!existing) {
      throw new NotFoundException("Template not found");
    }

    await prisma.template.delete({ where: { id: templateId } });
    await this.writeTemplateEvent(templateId, "template_deleted", context, {
      templateName: existing.templateName
    });

    return { id: templateId, deleted: true };
  }

  private async writeTemplateEvent(
    entityId: string,
    action: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "template",
      entityId,
      eventType: moduleScope("templates", action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });
  }
}

