import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import {
  UpsertGeographicCoverageDto,
  UpsertOfferDto,
  UpsertPlaybookDto,
  UpsertSendingIdentityDto,
  UpsertTemplateDto
} from "../dto/catalog.dto";
import { SequencePresetStepInputDto, UpsertSequencePresetDto } from "../dto/sequence.dto";
import { CampaignSubstrateCatalogService } from "../services/campaign-substrate-catalog.service";

@Controller()
export class CampaignSubstrateCatalogController {
  constructor(private readonly service: CampaignSubstrateCatalogService) {}

  @Get("playbooks")
  listPlaybooks() {
    return this.service.listPlaybooks();
  }

  @Post("playbooks")
  createPlaybook(@Body() dto: UpsertPlaybookDto) {
    return this.service.createPlaybook(dto);
  }

  @Get("playbooks/:id")
  getPlaybook(@Param("id") id: string) {
    return this.service.getPlaybook(id);
  }

  @Patch("playbooks/:id")
  updatePlaybook(@Param("id") id: string, @Body() dto: UpsertPlaybookDto) {
    return this.service.updatePlaybook(id, dto);
  }

  @Get("offers")
  listOffers() {
    return this.service.listOffers();
  }

  @Post("offers")
  createOffer(@Body() dto: UpsertOfferDto) {
    return this.service.createOffer(dto);
  }

  @Get("offers/:id")
  getOffer(@Param("id") id: string) {
    return this.service.getOffer(id);
  }

  @Patch("offers/:id")
  updateOffer(@Param("id") id: string, @Body() dto: UpsertOfferDto) {
    return this.service.updateOffer(id, dto);
  }

  @Get("sequence-presets")
  listSequencePresets() {
    return this.service.listSequencePresets();
  }

  @Post("sequence-presets")
  createSequencePreset(@Body() dto: UpsertSequencePresetDto) {
    return this.service.createSequencePreset(dto);
  }

  @Get("sequence-presets/:id")
  getSequencePreset(@Param("id") id: string) {
    return this.service.getSequencePreset(id);
  }

  @Patch("sequence-presets/:id")
  updateSequencePreset(@Param("id") id: string, @Body() dto: UpsertSequencePresetDto) {
    return this.service.updateSequencePreset(id, dto);
  }

  @Post("sequence-presets/:id/steps")
  createSequencePresetStep(@Param("id") id: string, @Body() dto: SequencePresetStepInputDto) {
    return this.service.createSequencePresetStep(id, dto);
  }

  @Patch("sequence-presets/:id/steps/:stepId")
  updateSequencePresetStep(@Param("id") id: string, @Param("stepId") stepId: string, @Body() dto: SequencePresetStepInputDto) {
    return this.service.updateSequencePresetStep(id, stepId, dto);
  }

  @Delete("sequence-presets/:id/steps/:stepId")
  deleteSequencePresetStep(@Param("id") id: string, @Param("stepId") stepId: string) {
    return this.service.deleteSequencePresetStep(id, stepId);
  }

  @Get("templates")
  listTemplates() {
    return this.service.listTemplates();
  }

  @Post("templates")
  createTemplate(@Body() dto: UpsertTemplateDto) {
    return this.service.createTemplate(dto);
  }

  @Get("templates/:id")
  getTemplate(@Param("id") id: string) {
    return this.service.getTemplate(id);
  }

  @Patch("templates/:id")
  updateTemplate(@Param("id") id: string, @Body() dto: UpsertTemplateDto) {
    return this.service.updateTemplate(id, dto);
  }

  @Get("geographic-coverages")
  listGeographicCoverages() {
    return this.service.listGeographicCoverages();
  }

  @Post("geographic-coverages")
  createGeographicCoverage(@Body() dto: UpsertGeographicCoverageDto) {
    return this.service.createGeographicCoverage(dto);
  }

  @Get("geographic-coverages/:id")
  getGeographicCoverage(@Param("id") id: string) {
    return this.service.getGeographicCoverage(id);
  }

  @Patch("geographic-coverages/:id")
  updateGeographicCoverage(@Param("id") id: string, @Body() dto: UpsertGeographicCoverageDto) {
    return this.service.updateGeographicCoverage(id, dto);
  }

  @Post("geographic-coverages/:id/rules")
  createGeographicCoverageRule(
    @Param("id") id: string,
    @Body() dto: { countryCode?: string; region?: string; city?: string; postalPrefix?: string; orderIndex: number }
  ) {
    return this.service.createGeographicCoverageRule(id, dto);
  }

  @Patch("geographic-coverages/:id/rules/:ruleId")
  updateGeographicCoverageRule(
    @Param("id") id: string,
    @Param("ruleId") ruleId: string,
    @Body() dto: { countryCode?: string; region?: string; city?: string; postalPrefix?: string; orderIndex: number }
  ) {
    return this.service.updateGeographicCoverageRule(id, ruleId, dto);
  }

  @Delete("geographic-coverages/:id/rules/:ruleId")
  deleteGeographicCoverageRule(@Param("id") id: string, @Param("ruleId") ruleId: string) {
    return this.service.deleteGeographicCoverageRule(id, ruleId);
  }

  @Get("sending-identities")
  listSendingIdentities() {
    return this.service.listSendingIdentities();
  }

  @Post("sending-identities")
  createSendingIdentity(@Body() dto: UpsertSendingIdentityDto) {
    return this.service.createSendingIdentity(dto);
  }

  @Get("sending-identities/:id")
  getSendingIdentity(@Param("id") id: string) {
    return this.service.getSendingIdentity(id);
  }

  @Patch("sending-identities/:id")
  updateSendingIdentity(@Param("id") id: string, @Body() dto: UpsertSendingIdentityDto) {
    return this.service.updateSendingIdentity(id, dto);
  }
}

