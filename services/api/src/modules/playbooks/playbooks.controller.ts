import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreatePlaybookDto } from "./dto/create-playbook.dto";
import { CreatePlaybookVersionDto } from "./dto/create-playbook-version.dto";
import { PlaybooksService } from "./playbooks.service";

@PrincipalTypes("operator")
@Roles("ADMIN")
@Controller("playbooks")
export class PlaybooksController {
  constructor(private readonly playbooksService: PlaybooksService) {}

  @Get()
  listPlaybooks() {
    return this.playbooksService.listPlaybooks();
  }

  @Get(":playbookId")
  getPlaybook(@Param("playbookId") playbookId: string) {
    return this.playbooksService.getPlaybook(playbookId);
  }

  @Post()
  createPlaybook(@Body() dto: CreatePlaybookDto, @RequestContext() context: TenantRequestContext) {
    return this.playbooksService.createPlaybook(dto, context);
  }

  @Patch(":playbookId")
  updatePlaybook(
    @Param("playbookId") playbookId: string,
    @Body() dto: Partial<CreatePlaybookDto>,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.playbooksService.updatePlaybook(playbookId, dto, context);
  }

  @Delete(":playbookId")
  deletePlaybook(@Param("playbookId") playbookId: string, @RequestContext() context: TenantRequestContext) {
    return this.playbooksService.deletePlaybook(playbookId, context);
  }

  @Get(":playbookId/versions")
  listVersions(@Param("playbookId") playbookId: string) {
    return this.playbooksService.listVersions(playbookId);
  }

  @Post("versions")
  createVersion(@Body() dto: CreatePlaybookVersionDto, @RequestContext() context: TenantRequestContext) {
    return this.playbooksService.createVersion(dto, context);
  }

  @Patch("versions/:versionId")
  updateVersion(
    @Param("versionId") versionId: string,
    @Body() dto: Partial<CreatePlaybookVersionDto>,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.playbooksService.updateVersion(versionId, dto, context);
  }

  @Post("versions/:versionId/approve")
  approveVersion(@Param("versionId") versionId: string, @RequestContext() context: TenantRequestContext) {
    return this.playbooksService.approveVersion(versionId, context);
  }

  @Post("versions/:versionId/deprecate")
  deprecateVersion(@Param("versionId") versionId: string, @RequestContext() context: TenantRequestContext) {
    return this.playbooksService.deprecateVersion(versionId, context);
  }
}
