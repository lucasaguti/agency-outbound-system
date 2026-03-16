import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { BenchmarksService } from "./benchmarks.service";
import { CreateBenchmarkDto } from "./dto/create-benchmark.dto";

@PrincipalTypes("operator")
@Roles("ADMIN")
@Controller("benchmarks")
export class BenchmarksController {
  constructor(private readonly benchmarksService: BenchmarksService) {}

  @Get()
  listBenchmarks() {
    return this.benchmarksService.listBenchmarks();
  }

  @Get(":benchmarkId")
  getBenchmark(@Param("benchmarkId") benchmarkId: string) {
    return this.benchmarksService.getBenchmark(benchmarkId);
  }

  @Post()
  createBenchmark(@Body() dto: CreateBenchmarkDto, @RequestContext() context: TenantRequestContext) {
    return this.benchmarksService.createBenchmark(dto, context);
  }

  @Patch(":benchmarkId")
  updateBenchmark(
    @Param("benchmarkId") benchmarkId: string,
    @Body() dto: Partial<CreateBenchmarkDto>,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.benchmarksService.updateBenchmark(benchmarkId, dto, context);
  }

  @Delete(":benchmarkId")
  deleteBenchmark(@Param("benchmarkId") benchmarkId: string, @RequestContext() context: TenantRequestContext) {
    return this.benchmarksService.deleteBenchmark(benchmarkId, context);
  }
}

