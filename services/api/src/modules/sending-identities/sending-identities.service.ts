import { Injectable, NotFoundException } from "@nestjs/common";
import {
  ReputationStatus,
  SendingIdentityStatus,
  WarmupState,
  prisma
} from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { NotificationsService } from "../notifications/notifications.service";
import { CreateSendingIdentityDto } from "./dto/create-sending-identity.dto";

@Injectable()
export class SendingIdentitiesService {
  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly notificationsService: NotificationsService
  ) {}

  async listSendingIdentities() {
    const identities = await prisma.sendingIdentity.findMany({
      orderBy: [{ createdAt: "desc" }]
    });

    return identities.map((identity) => this.withComputed(identity));
  }

  async getSendingIdentity(identityId: string) {
    const identity = await prisma.sendingIdentity.findUnique({ where: { id: identityId } });
    if (!identity) {
      throw new NotFoundException("Sending identity not found");
    }
    return this.withComputed(identity);
  }

  async createSendingIdentity(dto: CreateSendingIdentityDto, context: TenantRequestContext) {
    const created = await prisma.sendingIdentity.create({
      data: {
        clientId: dto.clientId,
        domainType: dto.domainType,
        domainName: dto.domainName,
        fromName: dto.fromName,
        fromEmail: dto.fromEmail,
        provider: dto.provider,
        status: dto.status ?? SendingIdentityStatus.PROVISIONING,
        spfStatus: dto.spfStatus ?? false,
        dkimStatus: dto.dkimStatus ?? false,
        dmarcStatus: dto.dmarcStatus ?? false,
        unsubscribeMode: dto.unsubscribeMode,
        complaintThreshold: dto.complaintThreshold,
        bounceThreshold: dto.bounceThreshold,
        dailySafeSendCap: dto.dailySafeSendCap,
        warmupState: dto.warmupState,
        reputationStatus: dto.reputationStatus
      }
    });

    await this.writeIdentityEvent(created.id, "identity_created", context, {
      status: created.status,
      domainType: created.domainType,
      domainName: created.domainName,
      provider: created.provider
    });

    return this.withComputed(created);
  }

  async updateSendingIdentity(
    identityId: string,
    dto: Partial<CreateSendingIdentityDto>,
    context: TenantRequestContext
  ) {
    await this.assertIdentityExists(identityId);

    const updated = await prisma.sendingIdentity.update({
      where: { id: identityId },
      data: {
        domainName: dto.domainName,
        fromName: dto.fromName,
        fromEmail: dto.fromEmail,
        provider: dto.provider,
        status: dto.status,
        unsubscribeMode: dto.unsubscribeMode,
        complaintThreshold: dto.complaintThreshold,
        bounceThreshold: dto.bounceThreshold,
        dailySafeSendCap: dto.dailySafeSendCap,
        reputationStatus: dto.reputationStatus,
        warmupState: dto.warmupState
      }
    });

    await this.writeIdentityEvent(updated.id, "identity_updated", context, {
      status: updated.status,
      warmupState: updated.warmupState,
      reputationStatus: updated.reputationStatus
    });

    return this.withComputed(updated);
  }

  async setAuthStatus(
    identityId: string,
    dto: Pick<CreateSendingIdentityDto, "spfStatus" | "dkimStatus" | "dmarcStatus">,
    context: TenantRequestContext
  ) {
    await this.assertIdentityExists(identityId);

    const updated = await prisma.sendingIdentity.update({
      where: { id: identityId },
      data: {
        spfStatus: dto.spfStatus,
        dkimStatus: dto.dkimStatus,
        dmarcStatus: dto.dmarcStatus
      }
    });

    await this.writeIdentityEvent(updated.id, "domain_auth_status_changed", context, {
      spfStatus: updated.spfStatus,
      dkimStatus: updated.dkimStatus,
      dmarcStatus: updated.dmarcStatus
    });

    return this.withComputed(updated);
  }

  async setWarmupState(
    identityId: string,
    dto: Pick<CreateSendingIdentityDto, "warmupState" | "dailySafeSendCap" | "reputationStatus">,
    context: TenantRequestContext
  ) {
    await this.assertIdentityExists(identityId);

    const updated = await prisma.sendingIdentity.update({
      where: { id: identityId },
      data: {
        warmupState: dto.warmupState,
        dailySafeSendCap: dto.dailySafeSendCap,
        reputationStatus: dto.reputationStatus
      }
    });

    await this.writeIdentityEvent(updated.id, "warmup_state_changed", context, {
      warmupState: updated.warmupState,
      dailySafeSendCap: updated.dailySafeSendCap,
      reputationStatus: updated.reputationStatus
    });

    return this.withComputed(updated);
  }

  async transitionLifecycle(
    identityId: string,
    targetStatus: SendingIdentityStatus,
    context: TenantRequestContext
  ) {
    await this.assertIdentityExists(identityId);

    const updated = await prisma.sendingIdentity.update({
      where: { id: identityId },
      data: { status: targetStatus }
    });

    const eventType =
      targetStatus === SendingIdentityStatus.ACTIVE
        ? "identity_activated"
        : targetStatus === SendingIdentityStatus.PAUSED
          ? "identity_paused"
          : targetStatus === SendingIdentityStatus.FAILED
            ? "identity_failed"
            : "identity_status_changed";

    await this.writeIdentityEvent(updated.id, eventType, context, {
      status: updated.status
    });

    if (targetStatus === SendingIdentityStatus.FAILED) {
      await this.notificationsService.notifySendingIdentityFailure({
        sendingIdentityId: updated.id,
        clientId: updated.clientId,
        fromEmail: updated.fromEmail,
        domainName: updated.domainName,
        status: updated.status
      });
    }

    return this.withComputed(updated);
  }

  async deleteSendingIdentity(identityId: string, context: TenantRequestContext) {
    const existing = await this.assertIdentityExists(identityId);

    await prisma.sendingIdentity.delete({ where: { id: identityId } });
    await this.writeIdentityEvent(identityId, "identity_deleted", context, {
      domainName: existing.domainName,
      fromEmail: existing.fromEmail
    });

    return { id: identityId, deleted: true };
  }

  private withComputed(identity: Awaited<ReturnType<typeof prisma.sendingIdentity.findUniqueOrThrow>>) {
    const launchReady =
      identity.status === SendingIdentityStatus.AUTHENTICATED ||
      identity.status === SendingIdentityStatus.WARMING ||
      identity.status === SendingIdentityStatus.ACTIVE
        ? identity.spfStatus &&
          identity.dkimStatus &&
          identity.dmarcStatus &&
          (identity.warmupState === WarmupState.WARMING || identity.warmupState === WarmupState.WARMED) &&
          identity.reputationStatus !== ReputationStatus.CRITICAL
        : false;

    return {
      ...identity,
      launchReady
    };
  }

  private async assertIdentityExists(identityId: string) {
    const identity = await prisma.sendingIdentity.findUnique({ where: { id: identityId } });
    if (!identity) {
      throw new NotFoundException("Sending identity not found");
    }
    return identity;
  }

  private async writeIdentityEvent(
    entityId: string,
    action: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "sending_identity",
      entityId,
      eventType: moduleScope("sending-identities", action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });
  }
}
