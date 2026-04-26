export type PrincipalType = "operator" | "client";

export type OperatorRole = "ADMIN" | "OPERATOR";
export type ClientRole = "MANAGER" | string;

export type AuthSession = {
  accessToken: string;
  sub: string;
  // v1.5 transition note:
  // client principal sessions are intentionally contained to agency-managed portal/transparency
  // use-cases and should not be treated as full product-parity account tracks.
  principalType: PrincipalType;
  role: OperatorRole | ClientRole;
  email: string;
  clientId?: string;
  ownershipAccountType?: "BUSINESS" | "AGENCY";
  rootTenantId?: string;
  scopedClientId?: string;
  exp?: number;
};

export type SessionStatus = "loading" | "authenticated" | "unauthenticated";

export type RouteSurface = "admin" | "operator" | "client";

export type LoginPrincipalType = PrincipalType;

export type LoginRequest = {
  email: string;
  password: string;
  principalType: LoginPrincipalType;
};

export type LoginResponse = {
  accessToken: string;
  principal: {
    sub: string;
    principalType: PrincipalType;
    role: string;
    email: string;
    clientId?: string;
    ownershipAccountType?: "BUSINESS" | "AGENCY";
    rootTenantId?: string;
    scopedClientId?: string;
  };
};
