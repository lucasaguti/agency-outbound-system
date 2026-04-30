import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { FitStatus, prisma, type Prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { DedupeService } from "../dedupe/dedupe.service";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CreateAccountDto } from "./dto/create-account.dto";
import { ImportAccountsDto } from "./dto/import-accounts.dto";
import { UpdateAccountDto } from "./dto/update-account.dto";
import { UpsertAccountDto } from "./dto/upsert-account.dto";

@Injectable()
export class AccountsService {
  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly dedupeService: DedupeService
  ) {}

  async listAccounts(input?: {
    clientId?: string;
    q?: string;
    geography?: string;
    fitStatus?: string;
    limit?: number;
  }) {
    const limit = typeof input?.limit === "number" ? Math.min(Math.max(input.limit, 1), 200) : 100;
    return prisma.account.findMany({
      where: {
        ...(input?.clientId ? { clientId: input.clientId } : {}),
        ...(input?.geography ? { geography: input.geography } : {}),
        ...(input?.fitStatus ? { fitStatus: input.fitStatus as FitStatus } : {}),
        ...(input?.q
          ? {
              OR: [
                { accountName: { contains: input.q, mode: "insensitive" } },
                { websiteOrDomain: { contains: input.q, mode: "insensitive" } },
                { geography: { contains: input.q, mode: "insensitive" } },
                { accountType: { contains: input.q, mode: "insensitive" } },
                { industrySegment: { contains: input.q, mode: "insensitive" } }
              ]
            }
          : {})
      },
      include: {
        contacts: {
          take: 5,
          orderBy: [{ updatedAt: "desc" }]
        },
        threads: {
          take: 5,
          orderBy: [{ updatedAt: "desc" }]
        }
      },
      orderBy: [{ createdAt: "desc" }]
      ,
      take: limit
    });
  }

  async getAccount(accountId: string) {
    const account = await prisma.account.findUnique({
      where: { id: accountId },
      include: {
        contacts: {
          orderBy: [{ updatedAt: "desc" }]
        },
        threads: {
          orderBy: [{ updatedAt: "desc" }],
          include: {
            handoffs: {
              orderBy: [{ createdAt: "desc" }],
              take: 5
            }
          }
        },
        initialCampaign: true
      }
    });
    if (!account) {
      throw new NotFoundException("Account not found");
    }
    return account;
  }

  async createAccount(dto: CreateAccountDto, context: TenantRequestContext) {
    const clientId = this.resolveClientId(dto.clientId, context);
    const duplicate = await this.dedupeService.detectAccountDuplicate({
      clientId,
      accountName: dto.accountName,
      websiteOrDomain: dto.websiteOrDomain,
      geography: dto.geography
    });
    if (duplicate) {
      throw new BadRequestException("Duplicate account detected for this client");
    }

    const created = await prisma.account.create({
      data: {
        clientId,
        initialCampaignId: dto.initialCampaignId,
        accountName: dto.accountName,
        websiteOrDomain: dto.websiteOrDomain,
        geography: dto.geography,
        accountType: dto.accountType,
        industrySegment: dto.industrySegment,
        fitStatus: dto.fitStatus ?? FitStatus.UNKNOWN,
        sourceProvenance: this.toJsonInput(dto.sourceProvenance),
        highValueAccountFlag: dto.highValueAccountFlag ?? false,
        triggerContext: this.toJsonInput(dto.triggerContext),
        accountPriorityScore: dto.accountPriorityScore
      }
    });

    await this.writeAccountEvent(created.id, "account_created", context, {
      clientId: created.clientId,
      accountName: created.accountName,
      websiteOrDomain: created.websiteOrDomain
    });

    return created;
  }

  async upsertAccount(dto: UpsertAccountDto, context: TenantRequestContext) {
    const payload = dto.update ?? dto.create;
    if (!payload) {
      throw new BadRequestException("Either create or update payload is required");
    }

    const matchField = dto.matchBy;
    let existingId: string | null = null;

    if (matchField === "id") {
      existingId = dto.id ?? null;
      if (!existingId) {
        throw new BadRequestException("id is required when matchBy is id");
      }
    }

    if (matchField === "websiteOrDomain") {
      if (!dto.websiteOrDomain) {
        throw new BadRequestException("websiteOrDomain is required when matchBy is websiteOrDomain");
      }
      const existing = await prisma.account.findFirst({
        where: {
          websiteOrDomain: dto.websiteOrDomain,
          clientId: payload.clientId ?? context.clientId ?? context.tenantId
        }
      });
      existingId = existing?.id ?? null;
    }

    if (matchField === "accountName") {
      if (!dto.accountName) {
        throw new BadRequestException("accountName is required when matchBy is accountName");
      }
      const existing = await prisma.account.findFirst({
        where: {
          accountName: dto.accountName,
          clientId: payload.clientId ?? context.clientId ?? context.tenantId
        }
      });
      existingId = existing?.id ?? null;
    }

    if (!existingId) {
      if (!dto.create) {
        throw new BadRequestException("create payload is required when no existing account is found");
      }
      return this.createAccount(dto.create, context);
    }

    return this.updateAccount(existingId, payload, context);
  }

  async importAccounts(dto: ImportAccountsDto, context: TenantRequestContext) {
    const created: string[] = [];
    const updated: string[] = [];

    for (const record of dto.records) {
      if (dto.upsert) {
        const matchBy = dto.matchBy ?? "websiteOrDomain";
        const result = await this.upsertAccount(
          {
            matchBy,
            websiteOrDomain: record.websiteOrDomain,
            accountName: record.accountName,
            create: record,
            update: record
          },
          context
        );
        if (result.createdAt.getTime() === result.updatedAt.getTime()) {
          created.push(result.id);
        } else {
          updated.push(result.id);
        }
        continue;
      }

      const result = await this.createAccount(record, context);
      created.push(result.id);
    }

    return {
      importedCount: dto.records.length,
      createdCount: created.length,
      updatedCount: updated.length,
      createdIds: created,
      updatedIds: updated
    };
  }

  async updateAccount(accountId: string, dto: UpdateAccountDto, context: TenantRequestContext) {
    const existing = await prisma.account.findUnique({ where: { id: accountId } });
    if (!existing) {
      throw new NotFoundException("Account not found");
    }

    const nextClientId = dto.clientId ?? existing.clientId;
    const nextName = dto.accountName ?? existing.accountName;
    const nextDomain = dto.websiteOrDomain ?? existing.websiteOrDomain;
    const nextGeography = dto.geography ?? existing.geography;
    const duplicate = await this.dedupeService.detectAccountDuplicate({
      clientId: nextClientId,
      accountName: nextName,
      websiteOrDomain: nextDomain,
      geography: nextGeography,
      excludeAccountId: existing.id
    });
    if (duplicate) {
      throw new BadRequestException("Duplicate account detected for this client");
    }

    const updated = await prisma.account.update({
      where: { id: accountId },
      data: {
        clientId: dto.clientId,
        initialCampaignId: dto.initialCampaignId,
        accountName: dto.accountName,
        websiteOrDomain: dto.websiteOrDomain,
        geography: dto.geography,
        accountType: dto.accountType,
        industrySegment: dto.industrySegment,
        fitStatus: dto.fitStatus,
        sourceProvenance: this.toJsonInput(dto.sourceProvenance),
        highValueAccountFlag: dto.highValueAccountFlag,
        triggerContext: this.toJsonInput(dto.triggerContext),
        accountPriorityScore: dto.accountPriorityScore
      }
    });

    await this.writeAccountEvent(updated.id, "account_updated", context, {
      accountName: updated.accountName,
      websiteOrDomain: updated.websiteOrDomain
    });

    return updated;
  }

  async deleteAccount(accountId: string, context: TenantRequestContext) {
    const existing = await prisma.account.findUnique({ where: { id: accountId } });
    if (!existing) {
      throw new NotFoundException("Account not found");
    }

    await prisma.account.delete({ where: { id: accountId } });
    await this.writeAccountEvent(accountId, "account_deleted", context, {
      accountName: existing.accountName
    });

    return {
      id: accountId,
      deleted: true
    };
  }

  private resolveClientId(clientId: string | undefined, context: TenantRequestContext): string {
    const resolved = clientId ?? context.clientId ?? context.tenantId;
    if (!resolved) {
      throw new BadRequestException("clientId is required");
    }
    return resolved;
  }

  private async writeAccountEvent(
    entityId: string,
    action: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "account",
      entityId,
      eventType: moduleScope("accounts", action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });
  }

  private toJsonInput(value: Record<string, unknown> | undefined): Prisma.InputJsonValue | undefined {
    if (value === undefined) {
      return undefined;
    }
    return value as Prisma.InputJsonValue;
  }
}
