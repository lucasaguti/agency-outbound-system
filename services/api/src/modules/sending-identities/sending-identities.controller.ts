import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, UnauthorizedException } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import { PrincipalTypes } from "../../common/decorators/principal-types.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { RequestContext } from "../../common/decorators/request-context.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { CreateSendingIdentityDto } from "./dto/create-sending-identity.dto";
import { SendGridProviderLinkExistingDto, SendGridProviderProvisionDto, SendGridProviderSyncDto } from "./dto/provider-auth.dto";
import { ProvisionSendingIdentityDnsDto, VerifySendingIdentityDnsDto } from "./dto/provision-sending-identity-dns.dto";
import { SendingIdentityDnsVerificationScheduler } from "./sending-identity-dns-verification.scheduler";
import { SendingIdentityDnsVerificationService } from "./sending-identity-dns-verification.service";
import { SendingIdentityDnsService } from "./sending-identity-dns.service";
import { SendingIdentitiesService } from "./sending-identities.service";

@PrincipalTypes("operator")
@Roles("ADMIN")
@Controller("sending-identities")
export class SendingIdentitiesController {
  private readonly dnsInternalToken = String((loadAppEnv() as Record<string, unknown>).SENDING_IDENTITY_DNS_INTERNAL_TOKEN ?? "").trim();

  constructor(
    private readonly sendingIdentitiesService: SendingIdentitiesService,
    private readonly sendingIdentityDnsService: SendingIdentityDnsService,
    private readonly sendingIdentityDnsVerificationService: SendingIdentityDnsVerificationService,
    private readonly sendingIdentityDnsVerificationScheduler: SendingIdentityDnsVerificationScheduler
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

  @Get(":identityId/provider/summary")
  getProviderSummary(@Param("identityId") identityId: string) {
    return this.sendingIdentitiesService.getProviderSummary(identityId);
  }

  @Post(":identityId/provider/sendgrid/provision")
  provisionSendgridProvider(
    @Param("identityId") identityId: string,
    @Body() dto: SendGridProviderProvisionDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.sendingIdentitiesService.provisionSendgridProvider(identityId, dto, context);
  }

  @Post(":identityId/provider/sendgrid/sync")
  syncSendgridProvider(
    @Param("identityId") identityId: string,
    @Body() dto: SendGridProviderSyncDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.sendingIdentitiesService.syncSendgridProvider(identityId, dto, context);
  }

  @Post(":identityId/provider/sendgrid/link-existing")
  linkExistingSendgridProvider(
    @Param("identityId") identityId: string,
    @Body() dto: SendGridProviderLinkExistingDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.sendingIdentitiesService.linkExistingSendgridProvider(identityId, dto, context);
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

  @Post(":identityId/dns/verify")
  verifyDns(
    @Param("identityId") identityId: string,
    @Body() dto: VerifySendingIdentityDnsDto,
    @RequestContext() context: TenantRequestContext
  ) {
    return this.sendingIdentityDnsVerificationService.verifyRecords(identityId, { ...dto, source: "manual" }, context);
  }

  @Public()
  @Post("internal/dns/verify")
  verifyDnsInternal(
    @Body() dto: { identityId?: string; idempotencyKey?: string; correlationId?: string; force?: boolean },
    @Headers("x-sending-identity-dns-token") executionToken?: string
  ) {
    if (!executionToken) {
      throw new UnauthorizedException("internal_token_missing");
    }
    if (executionToken !== this.dnsInternalToken) {
      throw new UnauthorizedException("internal_token_invalid");
    }

    return this.sendingIdentityDnsVerificationService.verifyRecords(
      String(dto.identityId ?? ""),
      {
        idempotencyKey: dto.idempotencyKey,
        correlationId: dto.correlationId,
        force: Boolean(dto.force),
        source: "worker"
      },
      { principalType: "operator", role: "ADMIN", requestedFromSurface: "unknown" }
    );
  }

  @Public()
  @Post("internal/dns/enqueue-verification")
  enqueueDnsVerificationInternal(
    @Body() dto: { correlationId?: string; maxIdentities?: number },
    @Headers("x-sending-identity-dns-token") executionToken?: string
  ) {
    if (!executionToken) {
      throw new UnauthorizedException("internal_token_missing");
    }
    if (executionToken !== this.dnsInternalToken) {
      throw new UnauthorizedException("internal_token_invalid");
    }

    const correlationId = String(dto.correlationId ?? "").trim() || `dns-scheduler-${Date.now()}`;
    return this.sendingIdentityDnsVerificationScheduler.enqueueNeededVerifications({
      correlationId,
      maxIdentities: dto.maxIdentities
    });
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
  activateIdentity(
    @Param("identityId") identityId: string,
    @Body() dto: { breakGlassReason?: string },
    @RequestContext() context: TenantRequestContext
  ) {
    return this.sendingIdentitiesService.transitionLifecycle(identityId, "ACTIVE", context, {
      breakGlassReason: dto?.breakGlassReason
    });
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
