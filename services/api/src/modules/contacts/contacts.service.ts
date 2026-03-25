import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { ContactSendableStatus, prisma, type Prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { DedupeService } from "../dedupe/dedupe.service";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CreateContactDto } from "./dto/create-contact.dto";
import { ImportContactsDto } from "./dto/import-contacts.dto";
import { UpdateContactDto } from "./dto/update-contact.dto";
import { UpsertContactDto } from "./dto/upsert-contact.dto";

@Injectable()
export class ContactsService {
  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly dedupeService: DedupeService
  ) {}

  async listContacts(input?: {
    clientId?: string;
    accountId?: string;
    buyerRole?: string;
    q?: string;
    limit?: number;
  }) {
    const limit = typeof input?.limit === "number" ? Math.min(Math.max(input.limit, 1), 200) : 100;
    return prisma.contact.findMany({
      where: {
        ...(input?.clientId ? { clientId: input.clientId } : {}),
        ...(input?.accountId ? { accountId: input.accountId } : {}),
        ...(input?.buyerRole ? { buyerRoleClassification: input.buyerRole } : {}),
        ...(input?.q
          ? {
              OR: [
                { firstName: { contains: input.q, mode: "insensitive" } },
                { lastName: { contains: input.q, mode: "insensitive" } },
                { email: { contains: input.q, mode: "insensitive" } },
                { buyerRoleClassification: { contains: input.q, mode: "insensitive" } },
                { location: { contains: input.q, mode: "insensitive" } },
                {
                  account: {
                    accountName: { contains: input.q, mode: "insensitive" }
                  }
                }
              ]
            }
          : {})
      },
      include: {
        account: true,
        qualificationRecords: {
          orderBy: [{ createdAt: "desc" }],
          take: 3
        },
        suppressions: {
          where: {
            activeFlag: true
          },
          orderBy: [{ createdAt: "desc" }],
          take: 3
        },
        threads: {
          orderBy: [{ updatedAt: "desc" }],
          take: 3
        }
      },
      orderBy: [{ createdAt: "desc" }]
      ,
      take: limit
    });
  }

  async getContact(contactId: string) {
    const contact = await prisma.contact.findUnique({
      where: { id: contactId },
      include: {
        account: true,
        qualificationRecords: {
          orderBy: [{ createdAt: "desc" }]
        },
        suppressions: {
          orderBy: [{ createdAt: "desc" }]
        },
        threads: {
          orderBy: [{ updatedAt: "desc" }],
          include: {
            handoffs: {
              orderBy: [{ createdAt: "desc" }],
              take: 5
            }
          }
        }
      }
    });
    if (!contact) {
      throw new NotFoundException("Contact not found");
    }
    return contact;
  }

  async createContact(dto: CreateContactDto, context: TenantRequestContext) {
    const clientId = this.resolveClientId(dto.clientId, context);
    const duplicate = await this.dedupeService.detectContactDuplicate({
      clientId,
      email: dto.email
    });
    if (duplicate) {
      throw new BadRequestException("Duplicate contact email detected for this client");
    }

    const created = await prisma.contact.create({
      data: {
        clientId,
        accountId: dto.accountId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        buyerRoleClassification: dto.buyerRoleClassification,
        location: dto.location,
        sourceProvenance: this.toJsonInput(dto.sourceProvenance),
        confidenceScore: dto.confidenceScore,
        sendableStatus: this.computeSendableStatus(dto),
        personalizationModeRequired: dto.personalizationModeRequired,
        highValueContactFlag: dto.highValueContactFlag ?? false,
        timezone: dto.timezone,
        title: dto.title,
        phone: dto.phone,
        linkedinUrl: dto.linkedinUrl,
        personalizationNotes: dto.personalizationNotes
      }
    });

    await this.writeContactEvent(created.id, "contact_created", context, {
      clientId: created.clientId,
      accountId: created.accountId,
      sendableStatus: created.sendableStatus,
      email: created.email
    });

    return created;
  }

  async upsertContact(dto: UpsertContactDto, context: TenantRequestContext) {
    const payload = dto.update ?? dto.create;
    if (!payload) {
      throw new BadRequestException("Either create or update payload is required");
    }

    let existingId: string | null = null;
    if (dto.matchBy === "id") {
      existingId = dto.id ?? null;
      if (!existingId) {
        throw new BadRequestException("id is required when matchBy is id");
      }
    }

    if (dto.matchBy === "email") {
      if (!dto.email) {
        throw new BadRequestException("email is required when matchBy is email");
      }

      const existing = await prisma.contact.findFirst({
        where: {
          email: dto.email,
          clientId: payload.clientId ?? context.clientId ?? context.tenantId
        }
      });

      existingId = existing?.id ?? null;
    }

    if (!existingId) {
      if (!dto.create) {
        throw new BadRequestException("create payload is required when no existing contact is found");
      }
      return this.createContact(dto.create, context);
    }

    return this.updateContact(existingId, payload, context);
  }

  async importContacts(dto: ImportContactsDto, context: TenantRequestContext) {
    const created: string[] = [];
    const updated: string[] = [];

    for (const record of dto.records) {
      if (dto.upsert) {
        const result = await this.upsertContact(
          {
            matchBy: "email",
            email: record.email,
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

      const result = await this.createContact(record, context);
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

  async updateContact(contactId: string, dto: UpdateContactDto, context: TenantRequestContext) {
    const existing = await prisma.contact.findUnique({ where: { id: contactId } });
    if (!existing) {
      throw new NotFoundException("Contact not found");
    }

    const nextClientId = dto.clientId ?? existing.clientId;
    const nextEmail = dto.email ?? existing.email;
    const duplicate = await this.dedupeService.detectContactDuplicate({
      clientId: nextClientId,
      email: nextEmail,
      excludeContactId: existing.id
    });
    if (duplicate) {
      throw new BadRequestException("Duplicate contact email detected for this client");
    }

    const merged = {
      ...existing,
      ...dto,
      sourceProvenance: dto.sourceProvenance ?? (existing.sourceProvenance as Record<string, unknown> | undefined)
    };

    const updated = await prisma.contact.update({
      where: { id: contactId },
      data: {
        clientId: dto.clientId,
        accountId: dto.accountId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        buyerRoleClassification: dto.buyerRoleClassification,
        location: dto.location,
        sourceProvenance: this.toJsonInput(dto.sourceProvenance),
        confidenceScore: dto.confidenceScore,
        sendableStatus: dto.sendableStatus ?? this.computeSendableStatus(merged),
        personalizationModeRequired: dto.personalizationModeRequired,
        highValueContactFlag: dto.highValueContactFlag,
        timezone: dto.timezone,
        title: dto.title,
        phone: dto.phone,
        linkedinUrl: dto.linkedinUrl,
        personalizationNotes: dto.personalizationNotes
      }
    });

    await this.writeContactEvent(updated.id, "contact_updated", context, {
      email: updated.email,
      sendableStatus: updated.sendableStatus
    });

    return updated;
  }

  async deleteContact(contactId: string, context: TenantRequestContext) {
    const existing = await prisma.contact.findUnique({ where: { id: contactId } });
    if (!existing) {
      throw new NotFoundException("Contact not found");
    }

    await prisma.contact.delete({ where: { id: contactId } });
    await this.writeContactEvent(contactId, "contact_deleted", context, {
      email: existing.email
    });

    return {
      id: contactId,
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

  private computeSendableStatus(input: {
    email?: string;
    firstName?: string;
    lastName?: string | null;
    accountId?: string;
    location?: string;
    buyerRoleClassification?: string;
    sourceProvenance?: Record<string, unknown> | null;
  }): ContactSendableStatus {
    const hasName = Boolean(input.firstName?.trim()) || Boolean(input.lastName?.trim());
    const hasSource = Boolean(input.sourceProvenance && Object.keys(input.sourceProvenance).length > 0);

    if (
      input.email?.trim() &&
      hasName &&
      input.accountId?.trim() &&
      input.location?.trim() &&
      input.buyerRoleClassification?.trim() &&
      hasSource
    ) {
      return ContactSendableStatus.SENDABLE;
    }

    return ContactSendableStatus.PENDING_REVIEW;
  }

  private async writeContactEvent(
    entityId: string,
    action: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "contact",
      entityId,
      eventType: moduleScope("contacts", action),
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
