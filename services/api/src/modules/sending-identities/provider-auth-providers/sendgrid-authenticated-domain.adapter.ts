import { Injectable } from "@nestjs/common";
import { loadAppEnv } from "@repo/config";
import type {
  ProviderAuthProvisionInput,
  ProviderAuthSyncResult,
  ProviderExpectedDnsRecord
} from "./provider-auth-adapter";
import { ProviderAuthAdapter } from "./provider-auth-adapter";

@Injectable()
export class SendGridAuthenticatedDomainAdapter extends ProviderAuthAdapter {
  private readonly env = loadAppEnv();

  getProviderType(): "SENDGRID" {
    return "SENDGRID";
  }

  async provisionAuthenticatedDomain(input: ProviderAuthProvisionInput): Promise<ProviderAuthSyncResult> {
    const key = this.readApiKey();
    if (!key) {
      return this.unconfiguredResult("sendgrid_provider_unconfigured", { input });
    }

    const payload = {
      domain: input.domainName,
      subdomain: "em",
      automatic_security: true,
      custom_spf: false,
      default: false,
      ips: [] as string[]
    };

    const response = await fetch(`${this.baseUrl()}/v3/whitelabel/domains`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": input.idempotencyKey
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const bodyText = await this.safeBody(response);
      const bodyJson = this.tryParseJson(bodyText);
      return this.normalizeProvisionFailure({
        statusCode: response.status,
        payload,
        bodyText,
        bodyJson
      });
    }

    const providerPayload = await this.safeJson(response);
    return this.normalizeResult(providerPayload, ["sendgrid_provider_auth_pending"]);
  }

  async getAuthenticatedDomain(providerExternalId: string): Promise<ProviderAuthSyncResult> {
    const key = this.readApiKey();
    if (!key) {
      return this.unconfiguredResult("sendgrid_provider_unconfigured", { providerExternalId });
    }

    const response = await fetch(`${this.baseUrl()}/v3/whitelabel/domains/${encodeURIComponent(providerExternalId)}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json"
      }
    });

    if (!response.ok) {
      return this.failedResult("sendgrid_provider_api_unreachable", {
        providerExternalId,
        statusCode: response.status,
        body: await this.safeBody(response)
      });
    }

    const providerPayload = await this.safeJson(response);
    return this.normalizeResult(providerPayload, []);
  }

  async syncAuthenticatedDomain(input: ProviderAuthProvisionInput): Promise<ProviderAuthSyncResult> {
    if (input.providerExternalId) {
      const firstRead = await this.getAuthenticatedDomain(input.providerExternalId);

      if (firstRead.providerAuthStatus === "PENDING") {
        const validateTriggered = await this.triggerAuthenticatedDomainValidate(input.providerExternalId);
        if (validateTriggered) {
          return this.getAuthenticatedDomain(input.providerExternalId);
        }
      }

      return firstRead;
    }
    return this.provisionAuthenticatedDomain(input);
  }

  normalizeExpectedDnsRecords(payloadEvidence: Record<string, unknown>): ProviderExpectedDnsRecord[] {
    return this.extractDnsRecords(payloadEvidence);
  }

  private normalizeResult(payload: unknown, fallbackReasons: string[]): ProviderAuthSyncResult {
    const envelope = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
    if (!envelope) {
      return this.failedResult("sendgrid_provider_invalid_response", { payload });
    }

    const providerExternalId = envelope.id !== undefined && envelope.id !== null ? String(envelope.id) : null;
    const valid = envelope.valid === true;
    const dns = this.extractDnsRecords(envelope);
    const checkedAt = new Date();

    if (valid) {
      return {
        providerExternalId,
        providerAuthStatus: "VERIFIED",
        reasonCodes: [],
        checkedAt,
        verifiedAt: checkedAt,
        expectedDnsRecords: dns,
        payloadEvidence: envelope
      };
    }

    const reasonCodes = fallbackReasons.length > 0 ? fallbackReasons : ["sendgrid_provider_auth_pending"];
    return {
      providerExternalId,
      providerAuthStatus: "PENDING",
      reasonCodes,
      checkedAt,
      verifiedAt: null,
      expectedDnsRecords: dns,
      payloadEvidence: envelope
    };
  }

  private extractDnsRecords(payload: Record<string, unknown>): ProviderExpectedDnsRecord[] {
    const dns = payload.dns;
    if (!dns || typeof dns !== "object") {
      return [];
    }

    const rows: ProviderExpectedDnsRecord[] = [];
    const record = dns as Record<string, unknown>;
    rows.push(...this.collectRecord(record.mail_cname, "CNAME"));
    rows.push(...this.collectRecord(record.dkim1, "CNAME"));
    rows.push(...this.collectRecord(record.dkim2, "CNAME"));
    rows.push(...this.collectRecord(record.spf, "TXT"));

    return rows.filter((entry) => entry.host.length > 0 && entry.expectedValue.length > 0);
  }

  private collectRecord(input: unknown, fallbackType: string): ProviderExpectedDnsRecord[] {
    if (!input || typeof input !== "object") {
      return [];
    }
    const record = input as Record<string, unknown>;
    const host = typeof record.host === "string" ? record.host : "";
    const expectedValue =
      typeof record.data === "string"
        ? record.data
        : typeof record.value === "string"
          ? record.value
          : typeof record.target === "string"
            ? record.target
            : "";
    const recordType = typeof record.type === "string" ? record.type : fallbackType;
    return [{ host, expectedValue, recordType }];
  }

  private async triggerAuthenticatedDomainValidate(providerExternalId: string): Promise<boolean> {
    const key = this.readApiKey();
    if (!key) {
      return false;
    }

    try {
      const response = await fetch(
        `${this.baseUrl()}/v3/whitelabel/domains/${encodeURIComponent(providerExternalId)}/validate`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json"
          }
        }
      );

      return response.ok;
    } catch {
      return false;
    }
  }

  private unconfiguredResult(reasonCode: string, payloadEvidence: Record<string, unknown>): ProviderAuthSyncResult {
    return {
      providerExternalId: null,
      providerAuthStatus: "UNCONFIGURED",
      reasonCodes: [reasonCode],
      checkedAt: new Date(),
      verifiedAt: null,
      expectedDnsRecords: [],
      payloadEvidence
    };
  }

  private failedResult(reasonCode: string, payloadEvidence: Record<string, unknown>): ProviderAuthSyncResult {
    return {
      providerExternalId: null,
      providerAuthStatus: "FAILED",
      reasonCodes: [reasonCode],
      checkedAt: new Date(),
      verifiedAt: null,
      expectedDnsRecords: [],
      payloadEvidence
    };
  }

  private normalizeProvisionFailure(input: {
    statusCode: number;
    payload: Record<string, unknown>;
    bodyText: string;
    bodyJson: unknown;
  }): ProviderAuthSyncResult {
    const providerMessages = this.readProviderErrorMessages(input.bodyJson);
    const duplicateMessage = providerMessages.find((entry) => {
      const lowered = entry.toLowerCase();
      return lowered.includes("already exists") && lowered.includes("domain");
    });

    if (input.statusCode === 400 && duplicateMessage) {
      return this.failedResult("sendgrid_provider_domain_already_exists", {
        providerOperationStatus: "FAILED_RECOVERABLE",
        remediationAction: "LINK_EXISTING_AUTHENTICATED_DOMAIN",
        remediationHint: "Use link-existing with the existing authenticated domain ID.",
        reasonCode: "sendgrid_provider_domain_already_exists",
        statusCode: input.statusCode,
        providerMessage: duplicateMessage,
        payload: input.payload,
        body: input.bodyText,
        errors: providerMessages
      });
    }

    return this.failedResult("sendgrid_provider_api_unreachable", {
      statusCode: input.statusCode,
      payload: input.payload,
      body: input.bodyText,
      errors: providerMessages
    });
  }

  private readProviderErrorMessages(bodyJson: unknown): string[] {
    if (!bodyJson || typeof bodyJson !== "object") {
      return [];
    }
    const record = bodyJson as Record<string, unknown>;
    if (!Array.isArray(record.errors)) {
      return [];
    }
    return record.errors
      .map((entry) => {
        if (!entry || typeof entry !== "object") return "";
        const message = (entry as Record<string, unknown>).message;
        return typeof message === "string" ? message.trim() : "";
      })
      .filter((entry) => entry.length > 0);
  }

  private readApiKey(): string {
    return String(this.env.SENDGRID_API_KEY ?? "").trim();
  }

  private baseUrl(): string {
    return String((this.env as Record<string, unknown>).SENDGRID_AUTH_DOMAIN_API_BASE_URL || "https://api.sendgrid.com").replace(
      /\/+$/,
      ""
    );
  }

  private async safeJson(response: Response): Promise<unknown> {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }

  private async safeBody(response: Response): Promise<string> {
    try {
      return await response.text();
    } catch {
      return "";
    }
  }

  private tryParseJson(input: string): unknown {
    try {
      return input ? JSON.parse(input) : null;
    } catch {
      return null;
    }
  }
}

