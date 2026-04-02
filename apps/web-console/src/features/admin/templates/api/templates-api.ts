import type { ApiRequest } from "@/lib/api-client";

export type TemplateRecord = Record<string, unknown>;

export type TemplateMutationInput = {
  playbookId: string;
  templateName: string;
  templateType: "FIRST_TOUCH" | "FOLLOW_UP_1" | "FOLLOW_UP_2" | "FOLLOW_UP_3" | "BREAKUP" | "MANUAL_REPLY_SUGGESTION";
  status?: "DRAFT" | "APPROVED" | "ARCHIVED";
  subjectFramework?: string;
  bodyFramework: string;
  usageNotes?: string;
  maxIdeasAllowed?: number;
  personalizationModeSupported?: "MINIMAL" | "LIGHT" | "DEEP";
};

export function createTemplatesApi(request: ApiRequest) {
  return {
    list() {
      return request<TemplateRecord[]>("/templates");
    },
    get(templateId: string) {
      return request<TemplateRecord>(`/templates/${templateId}`);
    },
    create(input: TemplateMutationInput) {
      return request<TemplateRecord>("/templates", {
        method: "POST",
        body: input
      });
    },
    update(templateId: string, input: Partial<TemplateMutationInput>) {
      return request<TemplateRecord>(`/templates/${templateId}`, {
        method: "PATCH",
        body: input
      });
    },
    approve(templateId: string) {
      return request<TemplateRecord>(`/templates/${templateId}/approve`, {
        method: "POST"
      });
    },
    archive(templateId: string) {
      return request<TemplateRecord>(`/templates/${templateId}/archive`, {
        method: "POST"
      });
    }
  };
}

