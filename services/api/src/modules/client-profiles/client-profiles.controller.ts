import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateClientProfileDto } from "./dto/create-client-profile.dto";
import { ClientProfilesService } from "./client-profiles.service";

@PrincipalTypes("operator")
@Roles("ADMIN")
@Controller("client-profiles")
export class ClientProfilesController {
  constructor(private readonly clientProfilesService: ClientProfilesService) {}

  @Get("client/:clientId")
  listClientProfiles(@Param("clientId") clientId: string) {
    return this.clientProfilesService.listClientProfiles(clientId);
  }

  @Get(":profileId")
  getClientProfile(@Param("profileId") profileId: string) {
    return this.clientProfilesService.getClientProfile(profileId);
  }

  @Post()
  createClientProfile(
    @Body() dto: CreateClientProfileDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.clientProfilesService.createClientProfile(dto, context);
  }

  @Patch(":profileId")
  updateClientProfile(
    @Param("profileId") profileId: string,
    @Body() dto: Partial<CreateClientProfileDto>,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.clientProfilesService.updateClientProfile(profileId, dto, context);
  }

  @Post(":profileId/activate")
  activateClientProfile(
    @Param("profileId") profileId: string,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.clientProfilesService.activateClientProfile(profileId, context);
  }

  @Delete(":profileId")
  deleteClientProfile(
    @Param("profileId") profileId: string,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.clientProfilesService.deleteClientProfile(profileId, context);
  }
}

