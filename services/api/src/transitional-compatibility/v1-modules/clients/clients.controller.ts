import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateClientDto } from "./dto/create-client.dto";
import { ClientsService } from "./clients.service";

@PrincipalTypes("operator")
@Controller("clients")
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Get()
  @Roles("ADMIN", "OPERATOR")
  listClients(@Query("includeInactive") includeInactive?: string) {
    return this.clientsService.listClients({ includeInactive: includeInactive === "true" });
  }

  @Get(":clientId")
  @Roles("ADMIN", "OPERATOR")
  getClient(@Param("clientId") clientId: string) {
    return this.clientsService.getClient(clientId);
  }

  @Post()
  @Roles("ADMIN")
  createClient(@Body() dto: CreateClientDto, @RequestContext() context: TenantRequestContext) {
    return this.clientsService.createClient(dto, context);
  }

  @Patch(":clientId")
  @Roles("ADMIN")
  updateClient(
    @Param("clientId") clientId: string,
    @Body() dto: Partial<CreateClientDto>,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.clientsService.updateClient(clientId, dto, context);
  }

  @Post(":clientId/archive")
  @Roles("ADMIN")
  archiveClient(@Param("clientId") clientId: string, @RequestContext() context: TenantRequestContext) {
    return this.clientsService.archiveClient(clientId, context);
  }

  @Get(":clientId/dependency-impact")
  @Roles("ADMIN")
  getClientDependencyImpact(@Param("clientId") clientId: string) {
    return this.clientsService.getClientDependencyImpact(clientId);
  }

  @Delete(":clientId")
  @Roles("ADMIN")
  deleteClient(@Param("clientId") clientId: string, @RequestContext() context: TenantRequestContext) {
    return this.clientsService.deleteClient(clientId, context);
  }

  @Get(":clientId/onboarding")
  @Roles("ADMIN", "OPERATOR")
  getClientOnboarding(@Param("clientId") clientId: string) {
    return this.clientsService.getClientOnboarding(clientId);
  }

  @Post(":clientId/onboarding/refresh")
  @Roles("ADMIN", "OPERATOR")
  refreshClientOnboarding(@Param("clientId") clientId: string, @RequestContext() context: TenantRequestContext) {
    return this.clientsService.refreshClientOnboarding(clientId, context);
  }
}
