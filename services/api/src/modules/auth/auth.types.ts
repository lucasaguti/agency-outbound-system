export type AuthPrincipalType = "operator" | "client";

export interface AuthTokenPayload {
  sub: string;
  principalType: AuthPrincipalType;
  role: string;
  clientId?: string;
  email: string;
}
