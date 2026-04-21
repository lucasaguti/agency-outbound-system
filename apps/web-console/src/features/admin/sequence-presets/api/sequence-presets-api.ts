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

function readOptionalText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

function normalizeSequencePresetRecord(record: SequencePresetRecord): SequencePresetRecord {
  return {
    ...record,
    name: readOptionalText(record.name) ?? readOptionalText(record.presetName)
  };
}

export function createSequencePresetsApi(request: ApiRequest) {
  return {
    list() {
      return request<SequencePresetRecord[]>("/sequence-presets").then((rows) => rows.map(normalizeSequencePresetRecord));
    },
    get(sequencePresetId: string) {
      return request<SequencePresetRecord>(`/sequence-presets/${sequencePresetId}`).then(normalizeSequencePresetRecord);
    },
    create(input: SequencePresetMutationInput) {
      return request<SequencePresetRecord>("/sequence-presets", {
        method: "POST",
        body: input
      }).then(normalizeSequencePresetRecord);
    },
    update(sequencePresetId: string, input: Partial<SequencePresetMutationInput>) {
      return request<SequencePresetRecord>(`/sequence-presets/${sequencePresetId}`, {
        method: "PATCH",
        body: input
      }).then(normalizeSequencePresetRecord);
    },
    approve(sequencePresetId: string) {
      return request<SequencePresetRecord>(`/sequence-presets/${sequencePresetId}/approve`, {
        method: "POST"
      }).then(normalizeSequencePresetRecord);
    },
    delete(sequencePresetId: string) {
      return request<Record<string, unknown>>(`/sequence-presets/${sequencePresetId}`, {
        method: "DELETE"
      });
    }
  };
}

