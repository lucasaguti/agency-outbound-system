import { Injectable } from "@nestjs/common";
import { TemplateStatus, TemplateType, prisma } from "@repo/db";
import { parseStepDefinitions } from "@repo/contracts";

type ResolutionSource =
  | "campaign_primary"
  | "step_recommended"
  | "playbook_approved"
  | "deterministic_fallback"
  | "unresolved";

@Injectable()
export class TemplateResolutionService {
  readPrimaryTemplateIds(templateSet: unknown): string[] {
    if (!this.isRecord(templateSet)) {
      return [];
    }

    const list = templateSet["primaryTemplateIds"];
    if (!Array.isArray(list)) {
      return [];
    }

    return list
      .filter((value): value is string => typeof value === "string")
      .map((value) => value.trim())
      .filter((value) => value.length > 0);
  }

  async resolvePrimaryTemplate(input: { templateSet: unknown }) {
    const ids = this.readPrimaryTemplateIds(input.templateSet);
    if (ids.length === 0) {
      return null;
    }

    return prisma.template.findFirst({
      where: {
        id: { in: ids },
        status: TemplateStatus.APPROVED
      },
      orderBy: [{ updatedAt: "desc" }]
    });
  }

  async resolveTemplateForStep(input: {
    campaign: {
      playbookVersion: { playbookId: string };
      templateSet: unknown;
    };
    stepNumber: number;
    stepDefinitions: unknown;
  }) {
    const stepDefinitions = parseStepDefinitions(input.stepDefinitions);
    const stepDefinition = stepDefinitions.find((entry) => entry.stepNumber === input.stepNumber) ?? null;
    const recommendedTemplateTypes = this.readRecommendedTemplateTypes(stepDefinition as unknown);
    const waitDays = Number(stepDefinition?.waitDays ?? 0);

    const primaryTemplateIds = this.readPrimaryTemplateIds(input.campaign.templateSet);

    if (primaryTemplateIds.length > 0) {
      const selected = await prisma.template.findFirst({
        where: {
          id: { in: primaryTemplateIds },
          playbookId: input.campaign.playbookVersion.playbookId,
          status: TemplateStatus.APPROVED
        },
        orderBy: [{ updatedAt: "desc" }]
      });

      if (selected) {
        return {
          selectedTemplate: selected,
          stepDefinition,
          recommendedTemplateTypes,
          waitDays,
          resolutionSource: "campaign_primary" as ResolutionSource
        };
      }
    }

    if (recommendedTemplateTypes.length > 0) {
      const selectedByRecommendation = await prisma.template.findFirst({
        where: {
          playbookId: input.campaign.playbookVersion.playbookId,
          status: TemplateStatus.APPROVED,
          templateType: { in: recommendedTemplateTypes as TemplateType[] }
        },
        orderBy: [{ updatedAt: "desc" }]
      });

      if (selectedByRecommendation) {
        return {
          selectedTemplate: selectedByRecommendation,
          stepDefinition,
          recommendedTemplateTypes,
          waitDays,
          resolutionSource: "step_recommended" as ResolutionSource
        };
      }
    }

    const approvedPlaybookTemplate = await prisma.template.findFirst({
      where: {
        playbookId: input.campaign.playbookVersion.playbookId,
        status: TemplateStatus.APPROVED
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    if (approvedPlaybookTemplate) {
      return {
        selectedTemplate: approvedPlaybookTemplate,
        stepDefinition,
        recommendedTemplateTypes,
        waitDays,
        resolutionSource: "playbook_approved" as ResolutionSource
      };
    }

    const fallbackTemplate = await this.resolveDeterministicFallbackTemplate(input.campaign.playbookVersion.playbookId);
    if (fallbackTemplate) {
      return {
        selectedTemplate: fallbackTemplate,
        stepDefinition,
        recommendedTemplateTypes,
        waitDays,
        resolutionSource: "deterministic_fallback" as ResolutionSource
      };
    }

    return {
      selectedTemplate: null,
      stepDefinition,
      recommendedTemplateTypes,
      waitDays,
      resolutionSource: "unresolved" as ResolutionSource
    };
  }

  private async resolveDeterministicFallbackTemplate(playbookId: string) {
    return prisma.template.findFirst({
      where: {
        playbookId,
        status: TemplateStatus.APPROVED,
        templateType: TemplateType.FIRST_TOUCH
      },
      orderBy: [{ updatedAt: "desc" }]
    });
  }

  private readRecommendedTemplateTypes(stepDefinition: unknown): string[] {
    if (!this.isRecord(stepDefinition)) {
      return [];
    }

    const recommended = stepDefinition["recommendedTemplateTypes"];
    if (!Array.isArray(recommended)) {
      return [];
    }

    return recommended
      .filter((value): value is string => typeof value === "string")
      .map((value) => value.trim())
      .filter((value) => value.length > 0);
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
  }
}

