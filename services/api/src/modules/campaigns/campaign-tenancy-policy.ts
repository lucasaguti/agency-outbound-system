import { BadRequestException } from "@nestjs/common";
import { CampaignType, TenantAccountType } from "@repo/db";

export interface CampaignTenancyPolicyInput {
  ownerAccountType?: TenantAccountType | null;
  campaignType: CampaignType;
  clientId?: string | null;
}

export interface CampaignTenancyDecision {
  allowed: boolean;
  reasonCodes: string[];
}

const REASON_OWNER_ACCOUNT_TYPE_REQUIRED = "owner_account_type_required";
const REASON_BUSINESS_CANNOT_CREATE_AGENCY = "business_account_cannot_create_agency_campaign";
const REASON_BUSINESS_MUST_NOT_BIND_CLIENT = "business_campaign_must_not_bind_client";
const REASON_AGENCY_REQUIRES_CLIENT = "agency_campaign_requires_client_context";

export interface ClientLayerAvailabilityInput {
  ownerAccountType?: TenantAccountType | null;
  campaignType?: CampaignType | null;
  clientId?: string | null;
  principalType?: "operator" | "client";
}

export interface ClientLayerAvailabilityDecision {
  enabled: boolean;
  reasonCodes: string[];
  allowsClientEntityBinding: boolean;
  allowsClientPortal: boolean;
  allowsWeeklySummaryClientLane: boolean;
}

function normalizeOwnerAccountType(ownerAccountType?: TenantAccountType | null): TenantAccountType | null {
  if (ownerAccountType === TenantAccountType.BUSINESS || ownerAccountType === TenantAccountType.AGENCY) {
    return ownerAccountType;
  }
  return null;
}

export function resolveCampaignTypeForPolicy(input: {
  campaignType?: CampaignType | null;
  clientId?: string | null;
}): CampaignType {
  if (input.campaignType) {
    return input.campaignType;
  }

  return input.clientId ? CampaignType.AGENCY : CampaignType.BUSINESS;
}

export function evaluateCampaignTenancyDecision(input: CampaignTenancyPolicyInput): CampaignTenancyDecision {
  const reasonCodes: string[] = [];
  const ownerAccountType = normalizeOwnerAccountType(input.ownerAccountType);

  if (!ownerAccountType) {
    reasonCodes.push(REASON_OWNER_ACCOUNT_TYPE_REQUIRED);
  }

  if (ownerAccountType === TenantAccountType.BUSINESS && input.campaignType === CampaignType.AGENCY) {
    reasonCodes.push(REASON_BUSINESS_CANNOT_CREATE_AGENCY);
  }

  if (input.campaignType === CampaignType.BUSINESS && input.clientId) {
    reasonCodes.push(REASON_BUSINESS_MUST_NOT_BIND_CLIENT);
  }

  if (input.campaignType === CampaignType.AGENCY && !input.clientId) {
    reasonCodes.push(REASON_AGENCY_REQUIRES_CLIENT);
  }

  return {
    allowed: reasonCodes.length === 0,
    reasonCodes
  };
}

export function assertAllowedCampaignOwnership(input: {
  ownerAccountType?: TenantAccountType | null;
  campaignType: CampaignType;
}): void {
  const ownerAccountType = normalizeOwnerAccountType(input.ownerAccountType);
  if (!ownerAccountType) {
    throw new BadRequestException(REASON_OWNER_ACCOUNT_TYPE_REQUIRED);
  }
  if (ownerAccountType === TenantAccountType.BUSINESS && input.campaignType === CampaignType.AGENCY) {
    throw new BadRequestException(REASON_BUSINESS_CANNOT_CREATE_AGENCY);
  }
}

export function assertCampaignClientBindingRules(input: {
  campaignType: CampaignType;
  clientId?: string | null;
}): void {
  if (input.campaignType === CampaignType.BUSINESS && input.clientId) {
    throw new BadRequestException(REASON_BUSINESS_MUST_NOT_BIND_CLIENT);
  }

  if (input.campaignType === CampaignType.AGENCY && !input.clientId) {
    throw new BadRequestException(REASON_AGENCY_REQUIRES_CLIENT);
  }
}

export function isClientLayerEnabledForCampaignContext(input: ClientLayerAvailabilityInput): boolean {
  return evaluateClientLayerAvailability(input).enabled;
}

export function evaluateClientLayerAvailability(input: ClientLayerAvailabilityInput): ClientLayerAvailabilityDecision {
  const reasonCodes: string[] = [];
  const ownerAccountType = normalizeOwnerAccountType(input.ownerAccountType);
  if (!ownerAccountType) {
    reasonCodes.push(REASON_OWNER_ACCOUNT_TYPE_REQUIRED);
  }
  const normalizedCampaignType =
    input.campaignType ?? (input.clientId ? CampaignType.AGENCY : undefined);

  if (ownerAccountType === TenantAccountType.BUSINESS) {
    reasonCodes.push("business_account_has_no_client_layer_v15");
    if (input.clientId) {
      reasonCodes.push("business_context_must_not_bind_client_layer");
    }
    if (input.principalType === "client") {
      reasonCodes.push("client_principal_requires_agency_ownership");
    }
  }

  if (ownerAccountType === TenantAccountType.AGENCY) {
    if (normalizedCampaignType === CampaignType.BUSINESS) {
      reasonCodes.push("agency_owner_business_campaign_has_no_client_layer");
    }

    if (normalizedCampaignType === CampaignType.AGENCY && !input.clientId) {
      reasonCodes.push(REASON_AGENCY_REQUIRES_CLIENT);
    }

    if (input.principalType === "client" && !input.clientId) {
      reasonCodes.push("client_principal_requires_client_scope");
    }
  }

  const enabled = reasonCodes.length === 0;
  const allowsClientEntityBinding =
    ownerAccountType === TenantAccountType.AGENCY && normalizedCampaignType === CampaignType.AGENCY;
  const allowsClientPortal = enabled;
  const allowsWeeklySummaryClientLane = enabled;

  return {
    enabled,
    reasonCodes,
    allowsClientEntityBinding,
    allowsClientPortal,
    allowsWeeklySummaryClientLane
  };
}

export function assertAgencyOnlyClientLayerAccess(input: ClientLayerAvailabilityInput): void {
  const decision = evaluateClientLayerAvailability(input);
  if (!decision.enabled) {
    throw new BadRequestException(decision.reasonCodes[0] ?? "client_layer_unavailable_for_context");
  }
}

