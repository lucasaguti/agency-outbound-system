import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";

@Injectable()
export class ResearchEvidenceNormalizationService {
  normalizeSourceUrl(value: string | undefined): string | undefined {
    if (!value || value.trim().length === 0) {
      return undefined;
    }
    return value.trim().toLowerCase().replace(/#.*$/, "").replace(/\/$/, "");
  }

  sourceHost(value: string | undefined): string | undefined {
    if (!value) {
      return undefined;
    }
    try {
      return new URL(value).host.toLowerCase();
    } catch {
      return undefined;
    }
  }

  contentHash(value: unknown): string {
    return createHash("sha256").update(JSON.stringify(value ?? null)).digest("hex");
  }

  snippetHash(value: string | undefined): string | undefined {
    if (!value || value.trim().length === 0) {
      return undefined;
    }
    return createHash("sha256").update(value.trim()).digest("hex");
  }
}

