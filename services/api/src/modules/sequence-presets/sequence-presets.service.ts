import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, SequencePresetStatus, prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CreateSequencePresetDto } from "./dto/create-sequence-preset.dto";

@Injectable()
export class SequencePresetsService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listSequencePresets() {
    return prisma.sequencePreset.findMany({
      orderBy: [{ createdAt: "desc" }]
    });
  }

  async getSequencePreset(sequencePresetId: string) {
    const preset = await prisma.sequencePreset.findUnique({ where: { id: sequencePresetId } });
    if (!preset) {
      throw new NotFoundException("Sequence preset not found");
    }
    return preset;
  }

  async createSequencePreset(dto: CreateSequencePresetDto, context: TenantRequestContext) {
    const created = await prisma.sequencePreset.create({
      data: {
        playbookId: dto.playbookId,
        name: dto.name,
        status: dto.status ?? SequencePresetStatus.DRAFT,
        stepCount: dto.stepDefinitions.length,
        stepDefinitions: this.toJsonInput(dto.stepDefinitions)
      }
    });

    await this.writePresetEvent(created.id, "sequence_preset_created", context, {
      status: created.status,
      stepCount: created.stepCount
    });

    return created;
  }

  async updateSequencePreset(
    sequencePresetId: string,
    dto: Partial<CreateSequencePresetDto>,
    context: TenantRequestContext
  ) {
    const existing = await prisma.sequencePreset.findUnique({ where: { id: sequencePresetId } });
    if (!existing) {
      throw new NotFoundException("Sequence preset not found");
    }

    const updated = await prisma.sequencePreset.update({
      where: { id: sequencePresetId },
      data: {
        name: dto.name,
        status: dto.status,
        stepCount: dto.stepDefinitions ? dto.stepDefinitions.length : undefined,
        stepDefinitions: this.toJsonInput(dto.stepDefinitions)
      }
    });

    await this.writePresetEvent(updated.id, "sequence_preset_updated", context, {
      status: updated.status,
      stepCount: updated.stepCount
    });

    return updated;
  }

  async approveSequencePreset(sequencePresetId: string, context: TenantRequestContext) {
    const updated = await prisma.sequencePreset.update({
      where: { id: sequencePresetId },
      data: { status: SequencePresetStatus.APPROVED }
    });

    await this.writePresetEvent(updated.id, "sequence_preset_approved", context, {
      status: updated.status
    });

    return updated;
  }

  async deleteSequencePreset(sequencePresetId: string, context: TenantRequestContext) {
    const existing = await prisma.sequencePreset.findUnique({ where: { id: sequencePresetId } });
    if (!existing) {
      throw new NotFoundException("Sequence preset not found");
    }

    await prisma.sequencePreset.delete({ where: { id: sequencePresetId } });
    await this.writePresetEvent(sequencePresetId, "sequence_preset_deleted", context, {
      name: existing.name
    });

    return { id: sequencePresetId, deleted: true };
  }

  private async writePresetEvent(
    entityId: string,
    action: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "sequence_preset",
      entityId,
      eventType: moduleScope("sequence_presets", action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });
  }

  private toJsonInput(value: unknown): Prisma.InputJsonValue {
    return value as Prisma.InputJsonValue;
  }
}

