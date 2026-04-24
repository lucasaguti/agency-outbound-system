import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { SuppressionReason, SuppressionScope, prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { ClearSuppressionDto } from "./dto/clear-suppression.dto";
import { CreateSuppressionDto } from "./dto/create-suppression.dto";
import { UpdateSuppressionDto } from "./dto/update-suppression.dto";

@Injectable()
export class SuppressionsService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listSuppressions(filter: {
    scope?: string;
    clientId?: string;
    campaignId?: string;
    contactId?: string;
    email?: string;
    activeFlag?: string;
  }) {
    const scope = this.parseScope(filter.scope);
    const activeFlag =
      filter.activeFlag === undefined ? undefined : filter.activeFlag.toLowerCase() === "true";

    return prisma.suppressionRecord.findMany({
      where: {
        scope,
        clientId: filter.clientId,
        campaignId: filter.campaignId,
        contactId: filter.contactId,
        email: filter.email ? this.normalizeEmail(filter.email) : undefined,
        activeFlag
      },
      orderBy: [{ createdAt: "desc" }]
    });
  }

  async getSuppression(suppressionId: string) {
    const suppression = await prisma.suppressionRecord.findUnique({ where: { id: suppressionId } });
    if (!suppression) {
      throw new NotFoundException("Suppression record not found");
    }
    return suppression;
  }

  async createSuppression(dto: CreateSuppressionDto, context: TenantRequestContext) {
    const resolved = await this.resolveCreateInput(dto, context);
    this.assertReasonScopePolicy(resolved.reason, resolved.scope);

    const created = await prisma.suppressionRecord.create({
      data: {
        scope: resolved.scope,
        reason: resolved.reason,
        clientId: resolved.clientId,
        campaignId: resolved.campaignId,
        contactId: resolved.contactId,
        email: resolved.email,
        cooldownEndsAt: resolved.cooldownEndsAt,
        sourceCampaignId: resolved.sourceCampaignId,
        sourceThreadId: resolved.sourceThreadId,
        activeFlag: true
      }
    });

    await this.writeSuppressionEvent(created.id, "suppression_created", context, {
      scope: created.scope,
      reason: created.reason,
      clientId: created.clientId,
      campaignId: created.campaignId,
      contactId: created.contactId,
      email: created.email
    });

    return created;
  }

  async updateSuppression(suppressionId: string, dto: UpdateSuppressionDto, context: TenantRequestContext) {
    const existing = await prisma.suppressionRecord.findUnique({ where: { id: suppressionId } });
    if (!existing) {
      throw new NotFoundException("Suppression record not found");
    }

    const nextReason = dto.reason ?? existing.reason;
    this.assertReasonScopePolicy(nextReason, existing.scope);

    const updated = await prisma.suppressionRecord.update({
      where: { id: suppressionId },
      data: {
        reason: dto.reason,
        activeFlag: dto.activeFlag,
        cooldownEndsAt: dto.cooldownEndsAt === undefined ? undefined : dto.cooldownEndsAt,
        sourceCampaignId: dto.sourceCampaignId,
        sourceThreadId: dto.sourceThreadId
      }
    });

    await this.writeSuppressionEvent(updated.id, "suppression_updated", context, {
      reason: updated.reason,
      activeFlag: updated.activeFlag,
      cooldownEndsAt: updated.cooldownEndsAt
    });

    return updated;
  }

  async clearSuppression(suppressionId: string, dto: ClearSuppressionDto, context: TenantRequestContext) {
    const existing = await prisma.suppressionRecord.findUnique({ where: { id: suppressionId } });
    if (!existing) {
      throw new NotFoundException("Suppression record not found");
    }

    const cleared = await prisma.suppressionRecord.update({
      where: { id: suppressionId },
      data: {
        activeFlag: false
      }
    });

    await this.writeSuppressionEvent(cleared.id, "suppression_cleared", context, {
      reason: dto.reason,
      previousReason: existing.reason
    });

    return cleared;
  }

  async deleteSuppression(suppressionId: string, context: TenantRequestContext) {
    const existing = await prisma.suppressionRecord.findUnique({ where: { id: suppressionId } });
    if (!existing) {
      throw new NotFoundException("Suppression record not found");
    }

    await prisma.suppressionRecord.delete({ where: { id: suppressionId } });
    await this.writeSuppressionEvent(suppressionId, "suppression_deleted", context, {
      scope: existing.scope,
      reason: existing.reason,
      email: existing.email
    });

    return {
      id: suppressionId,
      deleted: true
    };
  }

  async findApplicableSuppressions(input: {
    contactId: string;
    campaignId: string;
    clientId: string;
    email?: string;
  }) {
    const now = new Date();
    const email = input.email ? this.normalizeEmail(input.email) : undefined;

    return prisma.suppressionRecord.findMany({
      where: {
        activeFlag: true,
        OR: [{ cooldownEndsAt: null }, { cooldownEndsAt: { gt: now } }],
        AND: [
          {
            OR: [
              { contactId: input.contactId },
              ...(email ? [{ email }] : []),
              { contactId: null, email: null }
            ]
          },
          {
            OR: [
              { scope: SuppressionScope.GLOBAL },
              { scope: SuppressionScope.CLIENT, clientId: input.clientId },
              { scope: SuppressionScope.CAMPAIGN, campaignId: input.campaignId }
            ]
          }
        ]
      },
      orderBy: [{ createdAt: "desc" }]
    });
  }

  async writeContactBlockedBySuppressionEvent(input: {
    contactId: string;
    campaignId: string;
    reasons: string[];
    context?: TenantRequestContext;
  }) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "contact",
      entityId: input.contactId,
      eventType: moduleScope("suppressions", "contact_blocked"),
      eventSource: "SYSTEM_RULE",
      normalizedPayload: {
        context: input.context ?? {},
        payload: {
          campaignId: input.campaignId,
          reasons: input.reasons
        }
      }
    });
  }

  private parseScope(scope: string | undefined): SuppressionScope | undefined {
    if (!scope) {
      return undefined;
    }
    const normalized = scope.toUpperCase();
    if (normalized !== "GLOBAL" && normalized !== "CLIENT" && normalized !== "CAMPAIGN") {
      throw new BadRequestException("Invalid suppression scope filter");
    }
    return normalized as SuppressionScope;
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private assertReasonScopePolicy(reason: SuppressionReason, scope: SuppressionScope) {
    const globalOnly = new Set<SuppressionReason>([
      SuppressionReason.SPAM_COMPLAINT,
      SuppressionReason.LEGAL_REQUEST,
      SuppressionReason.INVALID_EMAIL,
      SuppressionReason.HARD_BOUNCE
    ]);
    const clientOnly = new Set<SuppressionReason>([SuppressionReason.UNSUBSCRIBE]);
    const clientOrCampaign = new Set<SuppressionReason>([
      SuppressionReason.COOLDOWN,
      SuppressionReason.DUPLICATE,
      SuppressionReason.EXISTING_CUSTOMER,
      SuppressionReason.EXCLUDED_ACCOUNT,
      SuppressionReason.DO_NOT_CONTACT
    ]);

    if (globalOnly.has(reason) && scope !== SuppressionScope.GLOBAL) {
      throw new BadRequestException(`Suppression reason ${reason} must use GLOBAL scope`);
    }

    if (clientOnly.has(reason) && scope !== SuppressionScope.CLIENT) {
      throw new BadRequestException(`Suppression reason ${reason} must use CLIENT scope`);
    }

    if (clientOrCampaign.has(reason) && scope === SuppressionScope.GLOBAL) {
      throw new BadRequestException(`Suppression reason ${reason} cannot use GLOBAL scope`);
    }
  }

  private async resolveCreateInput(dto: CreateSuppressionDto, context: TenantRequestContext) {
    let clientId = dto.clientId ?? context.clientId ?? context.tenantId;
    let campaignId = dto.campaignId;
    let contactId = dto.contactId;
    let email = dto.email ? this.normalizeEmail(dto.email) : undefined;

    if (!contactId && !email) {
      throw new BadRequestException("Either contactId or email is required");
    }

    if (campaignId) {
      const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
      if (!campaign) {
        throw new NotFoundException("Campaign not found");
      }
      clientId = clientId ?? campaign.clientId ?? undefined;
    }

    if (contactId) {
      const contact = await prisma.contact.findUnique({ where: { id: contactId } });
      if (!contact) {
        throw new NotFoundException("Contact not found");
      }
      clientId = clientId ?? contact.clientId;
      email = email ?? this.normalizeEmail(contact.email);
    }

    if (dto.scope === SuppressionScope.CLIENT && !clientId) {
      throw new BadRequestException("clientId is required for CLIENT scope suppression");
    }

    if (dto.scope === SuppressionScope.CAMPAIGN && !campaignId) {
      throw new BadRequestException("campaignId is required for CAMPAIGN scope suppression");
    }

    return {
      scope: dto.scope,
      reason: dto.reason,
      clientId: dto.scope === SuppressionScope.GLOBAL ? null : (clientId ?? null),
      campaignId: dto.scope === SuppressionScope.CAMPAIGN ? campaignId ?? null : null,
      contactId: contactId ?? null,
      email: email ?? null,
      cooldownEndsAt: dto.cooldownEndsAt,
      sourceCampaignId: dto.sourceCampaignId,
      sourceThreadId: dto.sourceThreadId
    };
  }

  private async writeSuppressionEvent(
    entityId: string,
    action: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "suppression",
      entityId,
      eventType: moduleScope("suppressions", action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });
  }
}
