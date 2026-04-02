import type { ApiRequest } from "@/lib/api-client";

export type SequencePresetRecord = Record<string, unknown>;

export type SequencePresetStepInput = {
  stepNumber: number;
  stepType: string;
  waitDays: number;
  recommendedTemplateTypes: Array<"FIRST_TOUCH" | "FOLLOW_UP_1" | "FOLLOW_UP_2" | "FOLLOW_UP_3" | "BREAKUP" | "MANUAL_REPLY_SUGGESTION">;
};

export type SequencePresetMutationInput = {
  playbookId: string;
  name: string;
  status?: "DRAFT" | "APPROVED" | "ARCHIVED";
  stepDefinitions: SequencePresetStepInput[];
};

export function createSequencePresetsApi(request: ApiRequest) {
  return {
    list() {
      return request<SequencePresetRecord[]>("/sequence-presets");
    },
    get(sequencePresetId: string) {
      return request<SequencePresetRecord>(`/sequence-presets/${sequencePresetId}`);
    },
    create(input: SequencePresetMutationInput) {
      return request<SequencePresetRecord>("/sequence-presets", {
        method: "POST",
        body: input
      });
    },
    update(sequencePresetId: string, input: Partial<SequencePresetMutationInput>) {
      return request<SequencePresetRecord>(`/sequence-presets/${sequencePresetId}`, {
        method: "PATCH",
        body: input
      });
    },
    approve(sequencePresetId: string) {
      return request<SequencePresetRecord>(`/sequence-presets/${sequencePresetId}/approve`, {
        method: "POST"
      });
    },
    delete(sequencePresetId: string) {
      return request<Record<string, unknown>>(`/sequence-presets/${sequencePresetId}`, {
        method: "DELETE"
      });
    }
  };
}

