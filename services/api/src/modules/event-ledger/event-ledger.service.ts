import { Injectable } from "@nestjs/common";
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

  async getPlaceholder() {
    return {
      module: "event-ledger",
      status: "ok"
    };
  }
}
