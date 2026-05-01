export type UserRole = "ADMIN";

export type RequestContext = {
  userId: string;
  role: UserRole;
  sessionId: string;
};

export type SessionState = "ACTIVE" | "REVOKED" | "EXPIRED";

export type ProviderConfigState = {
  sendgrid: "READY" | "NOT_CONFIGURED";
  openai: "READY" | "NOT_CONFIGURED";
  telegram: "READY" | "NOT_CONFIGURED";
};
