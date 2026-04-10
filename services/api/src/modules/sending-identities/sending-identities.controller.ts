import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateSendingIdentityDto } from "./dto/create-sending-identity.dto";
import { ProvisionSendingIdentityDnsDto } from "./dto/provision-sending-identity-dns.dto";
import { SendingIdentityDnsService } from "./sending-identity-dns.service";
import { SendingIdentitiesService } from "./sending-identities.service";

@PrincipalTypes("operator")
@Roles("ADMIN")
@Controller("sending-identities")
export class SendingIdentitiesController {
  constructor(
    private readonly sendingIdentitiesService: SendingIdentitiesService,
    private readonly sendingIdentityDnsService: SendingIdentityDnsService
  ) {}

  @Get()
  listSendingIdentities() {
    return this.sendingIdentitiesService.listSendingIdentities();
  }

  @Get(":identityId")
  getSendingIdentity(@Param("identityId") identityId: string) {
    return this.sendingIdentitiesService.getSendingIdentity(identityId);
  }

  @Get(":identityId/dns/records")
  getDnsRecords(@Param("identityId") identityId: string) {
    return this.sendingIdentitiesService.listDnsRecords(identityId);
  }

  @Get(":identityId/dns/check-runs")
  getDnsCheckRuns(@Param("identityId") identityId: string) {
    return this.sendingIdentitiesService.listDnsCheckRuns(identityId);
  }

  @Get(":identityId/dns/summary")
  getDnsSummary(@Param("identityId") identityId: string) {
    return this.sendingIdentitiesService.getDnsSummary(identityId);
  }

  @Post(":identityId/dns/provision")
  provisionDns(
    @Param("identityId") identityId: string,
    @Body() dto: ProvisionSendingIdentityDnsDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.sendingIdentityDnsService.provisionRecords(identityId, dto, context);
  }

  @Get(":identityId/dns/provisioning-session")
  getDnsProvisioningSession(@Param("identityId") identityId: string) {
    return this.sendingIdentityDnsService.getProvisioningSession(identityId);
  }

  @Post()
  createSendingIdentity(
    @Body() dto: CreateSendingIdentityDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.sendingIdentitiesService.createSendingIdentity(dto, context);
  }

  @Patch(":identityId")
  updateSendingIdentity(
    @Param("identityId") identityId: string,
    @Body() dto: Partial<CreateSendingIdentityDto>,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.sendingIdentitiesService.updateSendingIdentity(identityId, dto, context);
  }

  @Post(":identityId/auth-status")
  setAuthStatus(
    @Param("identityId") identityId: string,
    @Body() dto: Pick<CreateSendingIdentityDto, "spfStatus" | "dkimStatus" | "dmarcStatus">,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.sendingIdentitiesService.setAuthStatus(identityId, dto, context);
  }

  @Post(":identityId/warmup-state")
  setWarmupState(
    @Param("identityId") identityId: string,
    @Body() dto: Pick<CreateSendingIdentityDto, "warmupState" | "dailySafeSendCap" | "reputationStatus">,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.sendingIdentitiesService.setWarmupState(identityId, dto, context);
  }

  @Post(":identityId/activate")
  activateIdentity(@Param("identityId") identityId: string, @RequestContext() context: TenantRequestContext) {
    return this.sendingIdentitiesService.transitionLifecycle(identityId, "ACTIVE", context);
  }

  @Post(":identityId/pause")
  pauseIdentity(@Param("identityId") identityId: string, @RequestContext() context: TenantRequestContext) {
    return this.sendingIdentitiesService.transitionLifecycle(identityId, "PAUSED", context);
  }

  @Post(":identityId/fail")
  failIdentity(@Param("identityId") identityId: string, @RequestContext() context: TenantRequestContext) {
    return this.sendingIdentitiesService.transitionLifecycle(identityId, "FAILED", context);
  }

  @Delete(":identityId")
  deleteSendingIdentity(@Param("identityId") identityId: string, @RequestContext() context: TenantRequestContext) {
    return this.sendingIdentitiesService.deleteSendingIdentity(identityId, context);
  }
}
