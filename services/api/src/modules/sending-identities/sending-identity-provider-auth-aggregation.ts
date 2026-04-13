export type SendingIdentityProviderType = "NONE" | "SENDGRID";
export type SendingIdentityProviderAuthStatus = "UNCONFIGURED" | "PENDING" | "VERIFIED" | "FAILED" | "OVERRIDDEN";

export type SendingIdentityProviderSummary = {
  providerType: SendingIdentityProviderType;
  providerAuthStatus: SendingIdentityProviderAuthStatus;
  providerReady: boolean;
  providerExternalId: string | null;
  providerLastCheckedAt: string | null;
  providerVerifiedAt: string | null;
  providerReasonCodes: string[];
  providerEvidenceAvailable: boolean;
};

export function buildSendingIdentityProviderSummary(identity: {
  provider?: string;
  providerType?: string | null;
  providerAuthStatus?: string | null;
  providerExternalId?: string | null;
  providerLastCheckedAt?: Date | null;
  providerVerifiedAt?: Date | null;
  providerFailureReasonCode?: string | null;
  providerMetadata?: unknown;
}): SendingIdentityProviderSummary {
  const inferredFromProvider = String(identity.provider || "").toLowerCase().includes("sendgrid") ? "SENDGRID" : "NONE";
  const providerType = identity.providerType === "SENDGRID" ? "SENDGRID" : inferredFromProvider;
  const providerAuthStatus: SendingIdentityProviderAuthStatus =
    identity.providerAuthStatus === "PENDING" ||
    identity.providerAuthStatus === "VERIFIED" ||
    identity.providerAuthStatus === "FAILED" ||
    identity.providerAuthStatus === "OVERRIDDEN"
      ? identity.providerAuthStatus
      : "UNCONFIGURED";
  const providerReasonCodes = identity.providerFailureReasonCode ? [identity.providerFailureReasonCode] : [];
  return {
    providerType,
    providerAuthStatus,
    providerReady: providerAuthStatus === "VERIFIED",
    providerExternalId: identity.providerExternalId ?? null,
    providerLastCheckedAt: identity.providerLastCheckedAt?.toISOString() ?? null,
    providerVerifiedAt: identity.providerVerifiedAt?.toISOString() ?? null,
    providerReasonCodes,
    providerEvidenceAvailable:
      Boolean(identity.providerLastCheckedAt) ||
      Boolean(identity.providerVerifiedAt) ||
      Boolean(identity.providerExternalId) ||
      providerReasonCodes.length > 0 ||
      Boolean(identity.providerMetadata)
  };
}

