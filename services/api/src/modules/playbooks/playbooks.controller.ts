import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreatePlaybookDto } from "./dto/create-playbook.dto";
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

}
