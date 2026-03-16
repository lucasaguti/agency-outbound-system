import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CreateClientProfileDto } from "./dto/create-client-profile.dto";

@Injectable()
export class ClientProfilesService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listClientProfiles(clientId: string) {
    return prisma.clientProfile.findMany({
      where: { clientId },
      orderBy: [{ updatedAt: "desc" }]
    });
  }

  async getClientProfile(profileId: string) {
    const profile = await prisma.clientProfile.findUnique({ where: { id: profileId } });
    if (!profile) {
      throw new NotFoundException("Client profile not found");
    }
    return profile;
  }

  async createClientProfile(dto: CreateClientProfileDto, context: TenantRequestContext) {
    await this.assertClientExists(dto.clientId);
    this.assertProfileValidation(dto);

    return prisma.$transaction(async (tx) => {
      if (dto.activeFlag ?? true) {
        await tx.clientProfile.updateMany({
          where: { clientId: dto.clientId, activeFlag: true },
          data: { activeFlag: false }
        });
      }

      const created = await tx.clientProfile.create({
        data: this.toCreateData(dto)
      });

      await this.writeProfileEvent(created.id, "profile_updated", context, {
        clientId: created.clientId,
        activeFlag: created.activeFlag
      });

      return created;
    });
  }

  async updateClientProfile(
    profileId: string,
    dto: Partial<CreateClientProfileDto>,
    context: TenantRequestContext
  ) {
    const existing = await prisma.clientProfile.findUnique({ where: { id: profileId } });
    if (!existing) {
      throw new NotFoundException("Client profile not found");
    }

    this.assertProfileValidation(dto);

    return prisma.$transaction(async (tx) => {
      if (dto.activeFlag === true) {
        await tx.clientProfile.updateMany({
          where: { clientId: existing.clientId, activeFlag: true, NOT: { id: existing.id } },
          data: { activeFlag: false }
        });
      }

      const updated = await tx.clientProfile.update({
        where: { id: profileId },
        data: this.toUpdateData(dto)
      });

      await this.writeProfileEvent(updated.id, "profile_updated", context, {
        clientId: updated.clientId,
        activeFlag: updated.activeFlag
      });

      return updated;
    });
  }

  async activateClientProfile(profileId: string, context: TenantRequestContext) {
    const existing = await prisma.clientProfile.findUnique({ where: { id: profileId } });
    if (!existing) {
      throw new NotFoundException("Client profile not found");
    }

    return prisma.$transaction(async (tx) => {
      await tx.clientProfile.updateMany({
        where: { clientId: existing.clientId, activeFlag: true, NOT: { id: existing.id } },
        data: { activeFlag: false }
      });

      const activated = await tx.clientProfile.update({
        where: { id: profileId },
        data: { activeFlag: true }
      });

      await this.writeProfileEvent(activated.id, "profile_updated", context, {
        clientId: activated.clientId,
        activeFlag: activated.activeFlag
      });

      return activated;
    });
  }

  async deleteClientProfile(profileId: string, context: TenantRequestContext) {
    const existing = await prisma.clientProfile.findUnique({ where: { id: profileId } });
    if (!existing) {
      throw new NotFoundException("Client profile not found");
    }

    await prisma.clientProfile.delete({ where: { id: profileId } });
    await this.writeProfileEvent(profileId, "profile_deleted", context, {
      clientId: existing.clientId
    });

    return { id: profileId, deleted: true };
  }

  private async assertClientExists(clientId: string) {
    const client = await prisma.client.findUnique({ where: { id: clientId }, select: { id: true } });
    if (!client) {
      throw new BadRequestException("Client does not exist");
    }
  }

  private assertProfileValidation(dto: Partial<CreateClientProfileDto>) {
    if (dto.allowedSendWindowStartLocal && dto.allowedSendWindowEndLocal) {
      if (dto.allowedSendWindowStartLocal >= dto.allowedSendWindowEndLocal) {
        throw new BadRequestException("allowedSendWindowStartLocal must be before allowedSendWindowEndLocal");
      }
    }

    if (dto.allowedSendDays && dto.allowedSendDays.length === 0) {
      throw new BadRequestException("allowedSendDays must include at least one day");
    }
  }

  private toCreateData(dto: CreateClientProfileDto): Prisma.ClientProfileCreateInput {
    return {
      client: { connect: { id: dto.clientId } },
      serviceGeographies: this.toJsonArray(dto.serviceGeographies),
      excludedGeographies: this.toJsonArray(dto.excludedGeographies),
      buyerRoleTargets: this.toJsonArray(dto.buyerRoleTargets),
      activeFlag: dto.activeFlag ?? true,
      replySlaMinutes: dto.replySlaMinutes,
      allowedSendDays: dto.allowedSendDays,
      allowedSendWindowStartLocal: dto.allowedSendWindowStartLocal,
      allowedSendWindowEndLocal: dto.allowedSendWindowEndLocal,
      campaignFreezeDefaultDays: dto.campaignFreezeDefaultDays,
      campaignFreezeDefaultMinSent: dto.campaignFreezeDefaultMinSent,
      maxNewContactsPerDay: dto.maxNewContactsPerDay,
      maxTouchesPerContact: dto.maxTouchesPerContact,
      maxActiveThreads: dto.maxActiveThreads,
      maxContactsPerAccountWindow: dto.maxContactsPerAccountWindow,
      cooldownDaysNoReply: dto.cooldownDaysNoReply,
      cooldownDaysClosedLost: dto.cooldownDaysClosedLost,
      cooldownDaysDisqualified: dto.cooldownDaysDisqualified,
      manualReviewThreshold: dto.manualReviewThreshold
    };
  }

  private toUpdateData(dto: Partial<CreateClientProfileDto>): Prisma.ClientProfileUpdateInput {
    return {
      serviceGeographies: this.toJsonArray(dto.serviceGeographies),
      excludedGeographies: this.toJsonArray(dto.excludedGeographies),
      buyerRoleTargets: this.toJsonArray(dto.buyerRoleTargets),
      activeFlag: dto.activeFlag,
      replySlaMinutes: dto.replySlaMinutes,
      allowedSendDays: dto.allowedSendDays,
      allowedSendWindowStartLocal: dto.allowedSendWindowStartLocal,
      allowedSendWindowEndLocal: dto.allowedSendWindowEndLocal,
      campaignFreezeDefaultDays: dto.campaignFreezeDefaultDays,
      campaignFreezeDefaultMinSent: dto.campaignFreezeDefaultMinSent,
      maxNewContactsPerDay: dto.maxNewContactsPerDay,
      maxTouchesPerContact: dto.maxTouchesPerContact,
      maxActiveThreads: dto.maxActiveThreads,
      maxContactsPerAccountWindow: dto.maxContactsPerAccountWindow,
      cooldownDaysNoReply: dto.cooldownDaysNoReply,
      cooldownDaysClosedLost: dto.cooldownDaysClosedLost,
      cooldownDaysDisqualified: dto.cooldownDaysDisqualified,
      manualReviewThreshold: dto.manualReviewThreshold
    };
  }

  private toJsonArray(value: string[] | undefined): Prisma.InputJsonValue | undefined {
    if (value === undefined) {
      return undefined;
    }
    return value as unknown as Prisma.InputJsonValue;
  }

  private async writeProfileEvent(
    entityId: string,
    action: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "client_profile",
      entityId,
      eventType: moduleScope("client_profiles", action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });
  }
}

