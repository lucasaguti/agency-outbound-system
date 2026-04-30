import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateTemplateDto } from "./dto/create-template.dto";
import { TemplatesService } from "./templates.service";

@PrincipalTypes("operator")
@Roles("ADMIN")
@Controller("templates")
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Get()
  listTemplates() {
    return this.templatesService.listTemplates();
  }

  @Get(":templateId")
  getTemplate(@Param("templateId") templateId: string) {
    return this.templatesService.getTemplate(templateId);
  }

  @Post()
  createTemplate(@Body() dto: CreateTemplateDto, @RequestContext() context: TenantRequestContext) {
    return this.templatesService.createTemplate(dto, context);
  }

  @Patch(":templateId")
  updateTemplate(
    @Param("templateId") templateId: string,
    @Body() dto: Partial<CreateTemplateDto>,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.templatesService.updateTemplate(templateId, dto, context);
  }

  @Post(":templateId/approve")
  approveTemplate(@Param("templateId") templateId: string, @RequestContext() context: TenantRequestContext) {
    return this.templatesService.approveTemplate(templateId, context);
  }

  @Post(":templateId/archive")
  archiveTemplate(@Param("templateId") templateId: string, @RequestContext() context: TenantRequestContext) {
    return this.templatesService.archiveTemplate(templateId, context);
  }

  @Delete(":templateId")
  deleteTemplate(@Param("templateId") templateId: string, @RequestContext() context: TenantRequestContext) {
    return this.templatesService.deleteTemplate(templateId, context);
  }
}

