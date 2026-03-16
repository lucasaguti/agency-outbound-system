import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateSequencePresetDto } from "./dto/create-sequence-preset.dto";
import { SequencePresetsService } from "./sequence-presets.service";

@PrincipalTypes("operator")
@Roles("ADMIN")
@Controller("sequence-presets")
export class SequencePresetsController {
  constructor(private readonly sequencePresetsService: SequencePresetsService) {}

  @Get()
  listSequencePresets() {
    return this.sequencePresetsService.listSequencePresets();
  }

  @Get(":sequencePresetId")
  getSequencePreset(@Param("sequencePresetId") sequencePresetId: string) {
    return this.sequencePresetsService.getSequencePreset(sequencePresetId);
  }

  @Post()
  createSequencePreset(
    @Body() dto: CreateSequencePresetDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.sequencePresetsService.createSequencePreset(dto, context);
  }

  @Patch(":sequencePresetId")
  updateSequencePreset(
    @Param("sequencePresetId") sequencePresetId: string,
    @Body() dto: Partial<CreateSequencePresetDto>,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.sequencePresetsService.updateSequencePreset(sequencePresetId, dto, context);
  }

  @Post(":sequencePresetId/approve")
  approveSequencePreset(
    @Param("sequencePresetId") sequencePresetId: string,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.sequencePresetsService.approveSequencePreset(sequencePresetId, context);
  }

  @Delete(":sequencePresetId")
  deleteSequencePreset(
    @Param("sequencePresetId") sequencePresetId: string,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.sequencePresetsService.deleteSequencePreset(sequencePresetId, context);
  }
}

