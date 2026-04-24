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

function normalizeOwnerAccountType(ownerAccountType?: TenantAccountType | null): TenantAccountType {
  // Transitional default while Step 132 Phase B backfill classifies owner records explicitly.
  return ownerAccountType ?? TenantAccountType.AGENCY;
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

  if (ownerAccountType === TenantAccountType.BUSINESS && input.campaignType === CampaignType.AGENCY) {
    reasonCodes.push("business_account_cannot_create_agency_campaign");
  }

  if (input.campaignType === CampaignType.BUSINESS && input.clientId) {
    reasonCodes.push("business_campaign_must_not_bind_client");
  }

  if (input.campaignType === CampaignType.AGENCY && !input.clientId) {
    reasonCodes.push("agency_campaign_requires_client_context");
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
  if (ownerAccountType === TenantAccountType.BUSINESS && input.campaignType === CampaignType.AGENCY) {
    throw new BadRequestException("business_account_cannot_create_agency_campaign");
  }
}

export function assertCampaignClientBindingRules(input: {
  campaignType: CampaignType;
  clientId?: string | null;
}): void {
  if (input.campaignType === CampaignType.BUSINESS && input.clientId) {
    throw new BadRequestException("business_campaign_must_not_bind_client");
  }

  if (input.campaignType === CampaignType.AGENCY && !input.clientId) {
    throw new BadRequestException("agency_campaign_requires_client_context");
  }
}

