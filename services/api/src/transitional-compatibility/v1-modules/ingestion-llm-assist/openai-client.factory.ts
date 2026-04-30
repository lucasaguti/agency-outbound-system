import { Injectable } from "@nestjs/common";
import OpenAI from "openai";
import { LlmProviderConfigService } from "./llm-provider-config.service";

@Injectable()
export class OpenAiClientFactory {
  create(config: LlmProviderConfigService): OpenAI | null {
    const apiKey = config.openAiApiKey;
    if (!apiKey) {
      return null;
    }

    return new OpenAI({
      apiKey,
      baseURL: config.openAiBaseUrl,
      organization: config.openAiOrganizationId,
      project: config.openAiProjectId,
      timeout: config.timeoutMs
    });
  }
}

