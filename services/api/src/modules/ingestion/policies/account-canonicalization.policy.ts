import { Injectable } from "@nestjs/common";

@Injectable()
export class AccountCanonicalizationPolicy {
  deriveKey(input: { accountName: string; websiteOrDomain?: string | null; geography: string }): string {
    const domain = input.websiteOrDomain ? this.normalizeDomain(input.websiteOrDomain) : null;
    if (domain) {
      return `domain:${domain}`;
    }
    const name = this.normalizeText(input.accountName);
    const geo = this.normalizeText(input.geography);
    return `name_geo:${name}|${geo}`;
  }

  normalizeDomain(value: string): string {
    return value
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/\/.*$/, "")
      .replace(/\/+$/, "");
  }

  normalizeText(value: string): string {
    return value.trim().toLowerCase().replace(/\s+/g, " ");
  }
}

