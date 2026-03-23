import { BadRequestException, Injectable } from "@nestjs/common";
import type { Prisma } from "@repo/db";
import type { NormalizedEventWriteInput } from "../../common/types/event-ledger.type";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";

@Injectable()
export class EventLedgerService {
  constructor(private readonly prismaService: PrismaService) {}

  async writeNormalizedEvent(input: NormalizedEventWriteInput) {
    return this.prismaService.client.eventLedgerEntry.create({
      data: {
        entityType: input.entityType,
        entityId: input.entityId,
        eventType: input.eventType,
        eventSource: input.eventSource ?? "SYSTEM_RULE",
        normalizedPayload: input.normalizedPayload as Prisma.InputJsonValue | undefined,
        rawPayloadReference: input.rawPayloadReference
      }
    });
  }

  async listTimeline(input: {
    entityType?: string;
    entityId?: string;
    eventType?: string;
    limit?: number;
  }) {
    const where: Prisma.EventLedgerEntryWhereInput = {
      ...(input.entityType ? { entityType: input.entityType } : {}),
      ...(input.entityId ? { entityId: input.entityId } : {}),
      ...(input.eventType ? { eventType: input.eventType } : {})
    };

    if (!where.entityType && !where.entityId && !where.eventType) {
      throw new BadRequestException("At least one timeline filter is required");
    }

    const limit = typeof input.limit === "number" ? Math.min(Math.max(input.limit, 1), 100) : 50;

    return this.prismaService.client.eventLedgerEntry.findMany({
      where,
      orderBy: [{ timestamp: "desc" }, { createdAt: "desc" }],
      take: limit,
      select: {
        id: true,
        entityType: true,
        entityId: true,
        eventType: true,
        eventSource: true,
        timestamp: true,
        normalizedPayload: true
      }
    });
  }

  async getPlaceholder() {
    return {
      module: "event-ledger",
      status: "ok"
    };
  }
}
