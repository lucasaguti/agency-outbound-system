import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateClientDto } from "./dto/create-client.dto";
import { ClientsService } from "./clients.service";

@PrincipalTypes("operator")
@Roles("ADMIN")
@Controller("clients")
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Get()
  listClients() {
    return this.clientsService.listClients();
  }

  @Get(":clientId")
  getClient(@Param("clientId") clientId: string) {
    return this.clientsService.getClient(clientId);
  }

  @Post()
  createClient(@Body() dto: CreateClientDto, @RequestContext() context: TenantRequestContext) {
    return this.clientsService.createClient(dto, context);
  }

  @Patch(":clientId")
  updateClient(
    @Param("clientId") clientId: string,
    @Body() dto: Partial<CreateClientDto>,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.clientsService.updateClient(clientId, dto, context);
  }

  @Delete(":clientId")
  deleteClient(@Param("clientId") clientId: string, @RequestContext() context: TenantRequestContext) {
    return this.clientsService.deleteClient(clientId, context);
  }

  @Get(":clientId/onboarding")
  getClientOnboarding(@Param("clientId") clientId: string) {
    return this.clientsService.getClientOnboarding(clientId);
  }

  @Post(":clientId/onboarding/refresh")
  refreshClientOnboarding(@Param("clientId") clientId: string, @RequestContext() context: TenantRequestContext) {
    return this.clientsService.refreshClientOnboarding(clientId, context);
  }
}
