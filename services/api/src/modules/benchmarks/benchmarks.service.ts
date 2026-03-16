import { Injectable, NotFoundException } from "@nestjs/common";
import { prisma } from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { CreateBenchmarkDto } from "./dto/create-benchmark.dto";

@Injectable()
export class BenchmarksService {
  constructor(private readonly eventLedgerService: EventLedgerService) {}

  async listBenchmarks() {
    return prisma.industryBenchmarkProfile.findMany({ orderBy: [{ createdAt: "desc" }] });
  }

  async getBenchmark(benchmarkId: string) {
    const benchmark = await prisma.industryBenchmarkProfile.findUnique({ where: { id: benchmarkId } });
    if (!benchmark) {
      throw new NotFoundException("Benchmark profile not found");
    }
    return benchmark;
  }

  async createBenchmark(dto: CreateBenchmarkDto, context: TenantRequestContext) {
    const created = await prisma.industryBenchmarkProfile.create({
      data: {
        playbookId: dto.playbookId,
        name: dto.name,
        replyRateLow: dto.replyRateLow,
        replyRateHigh: dto.replyRateHigh,
        positiveReplyRateLow: dto.positiveReplyRateLow,
        positiveReplyRateHigh: dto.positiveReplyRateHigh,
        qualifiedReplyRateLow: dto.qualifiedReplyRateLow,
        qualifiedReplyRateHigh: dto.qualifiedReplyRateHigh,
        expectedHandoffRateLow: dto.expectedHandoffRateLow,
        expectedHandoffRateHigh: dto.expectedHandoffRateHigh,
        expectedDaysToSignal: dto.expectedDaysToSignal,
        notes: dto.notes
      }
    });

    await this.writeBenchmarkEvent(created.id, "benchmark_created", context, { name: created.name });

    return created;
  }

  async updateBenchmark(
    benchmarkId: string,
    dto: Partial<CreateBenchmarkDto>,
    context: TenantRequestContext
  ) {
    const existing = await prisma.industryBenchmarkProfile.findUnique({ where: { id: benchmarkId } });
    if (!existing) {
      throw new NotFoundException("Benchmark profile not found");
    }

    const updated = await prisma.industryBenchmarkProfile.update({
      where: { id: benchmarkId },
      data: {
        name: dto.name,
        replyRateLow: dto.replyRateLow,
        replyRateHigh: dto.replyRateHigh,
        positiveReplyRateLow: dto.positiveReplyRateLow,
        positiveReplyRateHigh: dto.positiveReplyRateHigh,
        qualifiedReplyRateLow: dto.qualifiedReplyRateLow,
        qualifiedReplyRateHigh: dto.qualifiedReplyRateHigh,
        expectedHandoffRateLow: dto.expectedHandoffRateLow,
        expectedHandoffRateHigh: dto.expectedHandoffRateHigh,
        expectedDaysToSignal: dto.expectedDaysToSignal,
        notes: dto.notes
      }
    });

    await this.writeBenchmarkEvent(updated.id, "benchmark_updated", context, { name: updated.name });

    return updated;
  }

  async deleteBenchmark(benchmarkId: string, context: TenantRequestContext) {
    const existing = await prisma.industryBenchmarkProfile.findUnique({ where: { id: benchmarkId } });
    if (!existing) {
      throw new NotFoundException("Benchmark profile not found");
    }

    await prisma.industryBenchmarkProfile.delete({ where: { id: benchmarkId } });
    await this.writeBenchmarkEvent(benchmarkId, "benchmark_deleted", context, { name: existing.name });

    return { id: benchmarkId, deleted: true };
  }

  private async writeBenchmarkEvent(
    entityId: string,
    action: string,
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "industry_benchmark_profile",
      entityId,
      eventType: moduleScope("benchmarks", action),
      eventSource: "OPERATOR_ACTION",
      normalizedPayload: {
        context,
        payload
      }
    });
  }
}

