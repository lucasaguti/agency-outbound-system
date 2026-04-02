import { Injectable } from "@nestjs/common";

@Injectable()
export class CandidateCompositionService {
  compose(input: {
    firstName: string;
    accountName?: string | null;
    stepNumber: number;
    subjectFramework?: string | null;
    bodyFramework?: string | null;
  }) {
    const subjectTemplate = input.subjectFramework?.trim() || "step {{stepNumber}} for {{firstName}}";
    const bodyTemplate =
      input.bodyFramework?.trim() ||
      "Hi {{firstName}},\n\nSharing a quick idea related to {{accountName}}.\n\n— outbound team";

    const values: Record<string, string> = {
      firstName: input.firstName,
      accountName: input.accountName ?? "your team",
      stepNumber: String(input.stepNumber)
    };

    return {
      subjectRendered: this.renderTemplate(subjectTemplate, values),
      bodyRendered: this.renderTemplate(bodyTemplate, values)
    };
  }

  private renderTemplate(template: string, values: Record<string, string>): string {
    return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, token: string) => {
      const key = token.trim();
      return values[key] ?? "";
    });
  }
}

