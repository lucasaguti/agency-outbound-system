import { Injectable, NotFoundException } from "@nestjs/common";
import { ClientStatus, OfferStatus, prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CreateClientDto } from "./dto/create-client.dto";

@Injectable()
export class ClientsService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listClients() {
    return prisma.client.findMany({
      include: {
        _count: {
          select: {
            campaigns: true,
            profiles: true,
            offers: true,
            sendingIdentities: true
          }
        }
      },
      orderBy: [{ createdAt: "desc" }]
    });
  }

  async getClient(clientId: string) {
    const client = await prisma.client.findUnique({
      where: { id: clientId },
      include: {
        _count: {
          select: {
            campaigns: true,
            profiles: true,
            offers: true,
            sendingIdentities: true
          }
        }
      }
    });
    if (!client) {
      throw new NotFoundException("Client not found");
    }
    return client;
  }

  async createClient(dto: CreateClientDto, context: TenantRequestContext) {
    const created = await prisma.client.create({
      data: {
        legalName: dto.legalName,
        displayName: dto.displayName,
        status: dto.status ?? ClientStatus.ONBOARDING,
        industryPlaybookId: dto.industryPlaybookId,
        primaryContactName: dto.primaryContactName,
        primaryContactEmail: dto.primaryContactEmail,
        commercialModelType: dto.commercialModelType,
        estimatedMonthlyContractValue: dto.estimatedMonthlyContractValue
      }
    });

    await this.writeClientEvent(created.id, "client_created", context, {
      status: created.status,
      displayName: created.displayName
    });

    return created;
  }

  async updateClient(clientId: string, dto: Partial<CreateClientDto>, context: TenantRequestContext) {
    const existing = await prisma.client.findUnique({ where: { id: clientId } });
    if (!existing) {
      throw new NotFoundException("Client not found");
    }

    const updated = await prisma.client.update({
      where: { id: clientId },
      data: {
        legalName: dto.legalName,
        displayName: dto.displayName,
        status: dto.status,
        industryPlaybookId: dto.industryPlaybookId,
        primaryContactName: dto.primaryContactName,
        primaryContactEmail: dto.primaryContactEmail,
        commercialModelType: dto.commercialModelType,
        estimatedMonthlyContractValue: dto.estimatedMonthlyContractValue
      }
    });

    await this.writeClientEvent(updated.id, "client_updated", context, {
      status: updated.status,
      displayName: updated.displayName
    });

    return updated;
  }

  async deleteClient(clientId: string, context: TenantRequestContext) {
    const existing = await prisma.client.findUnique({ where: { id: clientId } });
    if (!existing) {
      throw new NotFoundException("Client not found");
    }

    await prisma.client.delete({ where: { id: clientId } });
    await this.writeClientEvent(clientId, "client_deleted", context, {
      displayName: existing.displayName
    });

    return { id: clientId, deleted: true };
  }

  async getClientOnboarding(clientId: string) {
    const client = await prisma.client.findUnique({
      where: { id: clientId },
      include: {
        profiles: {
          where: { activeFlag: true },
          orderBy: [{ updatedAt: "desc" }],
          take: 1
        },
        offers: {
          where: { status: { not: OfferStatus.ARCHIVED } },
          orderBy: [{ updatedAt: "desc" }]
        },
        sendingIdentities: {
          orderBy: [{ updatedAt: "desc" }]
        },
        campaigns: {
          orderBy: [{ updatedAt: "desc" }],
          take: 10,
          select: {
            id: true,
            campaignName: true,
            status: true,
            createdAt: true,
            updatedAt: true
          }
        },
        _count: {
          select: {
            campaigns: true
          }
        }
      }
    });

    if (!client) {
      throw new NotFoundException("Client not found");
    }

    const activeProfile = client.profiles[0] ?? null;

    return {
      client: {
        id: client.id,
        legalName: client.legalName,
        displayName: client.displayName,
        status: client.status,
        primaryContactName: client.primaryContactName,
        primaryContactEmail: client.primaryContactEmail,
        createdAt: client.createdAt,
        updatedAt: client.updatedAt
      },
      activeProfile,
      currentOffers: client.offers,
      sendingIdentities: client.sendingIdentities,
      campaignSummary: {
        totalCampaigns: client._count.campaigns,
        latestCampaigns: client.campaigns
      }
    };
  }

  private async writeClientEvent(
    entityId: string,
    action: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "client",
      entityId,
      eventType: moduleScope("clients", action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });
  }
}
