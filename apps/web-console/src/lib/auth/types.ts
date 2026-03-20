export type PrincipalType = "operator" | "client";

export type AuthSession = {
  token: string;
  role: string;
  principalType: PrincipalType;
  email?: string;
  exp?: number;
};

export type RouteSurface = "admin" | "operator" | "client";
