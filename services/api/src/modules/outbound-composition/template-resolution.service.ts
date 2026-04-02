import { Injectable } from "@nestjs/common";
import { prisma } from "@repo/db";

@Injectable()
export class TemplateResolutionService {
  async resolvePrimaryTemplate(input: { templateSet: unknown }) {
    const primaryTemplateId = this.readPrimaryTemplateId(input.templateSet);
    if (!primaryTemplateId) {
      return null;
    }

    return prisma.template.findUnique({ where: { id: primaryTemplateId } });
  }

  private readPrimaryTemplateId(templateSet: unknown): string | null {
    if (!this.isRecord(templateSet)) {
      return null;
    }

    const list = templateSet["primaryTemplateIds"];
    if (!Array.isArray(list)) {
      return null;
    }

    const first = list.find((value) => typeof value === "string" && value.trim().length > 0);
    return typeof first === "string" ? first : null;
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
  }
}

