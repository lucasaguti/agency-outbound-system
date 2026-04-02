import { Injectable } from "@nestjs/common";
import type { CompositionContextEnvelope, OutboundComposerOutput } from "@repo/contracts";

@Injectable()
export class DeterministicTemplateComposer {
  compose(envelope: CompositionContextEnvelope): OutboundComposerOutput {
    const subjectTemplate =
      envelope.stepContext.selectedTemplateFramework?.subjectFramework ??
      "{{firstName}}, quick idea for {{accountName}}";
    const bodyTemplate =
      envelope.stepContext.selectedTemplateFramework?.bodyFramework ??
      "Hi {{firstName}},\n\nI have a quick idea for {{accountName}} that may help with {{icpSummary}}.\n\n— {{campaignName}}";

    const tokens = this.buildMergeValues(envelope);
    const subjectRendered = this.renderTemplate(subjectTemplate, tokens).trim();
    const bodyRendered = this.renderTemplate(bodyTemplate, tokens).trim();

    const factsUsed = ["firstName", "accountName", "campaignName", "offerSummary", "icpSummary"].filter(
      (key) => (tokens[key] ?? "").trim().length > 0
    );

    return {
      subjectRendered,
      bodyRendered,
      personalizationSummary: envelope.candidateContext.personalizationRichness,
      factsUsed,
      warnings: [],
      confidence: 0.8
    };
  }

  private buildMergeValues(envelope: CompositionContextEnvelope): Record<string, string> {
    const contact = this.asRecord(envelope.candidateContext.canonicalContact);
    const account = this.asRecord(envelope.candidateContext.canonicalAccount);

    return {
      firstName: this.read(contact, "firstName", "there"),
      lastName: this.read(contact, "lastName", ""),
      title: this.read(contact, "title", ""),
      accountName: this.read(account, "accountName", "your team"),
      campaignName: envelope.campaignContext.campaignName,
      offerSummary: envelope.campaignContext.offerSummary ?? "our offer",
      icpSummary: envelope.campaignContext.icpSummary ?? "your current priorities",
      stepNumber: String(envelope.systemContext.stepNumber)
    };
  }

  private renderTemplate(template: string, values: Record<string, string>): string {
    return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, token: string) => {
      const key = token.trim();
      return values[key] ?? "";
    });
  }

  private asRecord(value: unknown): Record<string, unknown> {
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  }

  private read(record: Record<string, unknown>, key: string, fallback: string): string {
    const value = record[key];
    return typeof value === "string" && value.trim().length > 0 ? value : fallback;
  }
}

