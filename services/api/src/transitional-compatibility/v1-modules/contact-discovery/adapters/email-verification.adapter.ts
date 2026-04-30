import { ContactVerificationStatus } from "@repo/db";

export interface EmailVerificationInput {
  email: string;
  accountDomain?: string | null;
}

export interface EmailVerificationOutput {
  sourceName: string;
  status: ContactVerificationStatus;
  reason?: string;
  confidenceDelta?: number;
  evidence?: Record<string, unknown>;
}

export abstract class EmailVerificationAdapter {
  abstract readonly sourceName: string;

  abstract verifyEmail(input: EmailVerificationInput): Promise<EmailVerificationOutput>;
}

