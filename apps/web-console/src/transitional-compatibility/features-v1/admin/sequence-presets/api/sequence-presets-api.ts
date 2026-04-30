import type { ApiRequest } from "@/lib/api-client";
import type { AdminAdapterRecord, SequencePresetAdapter } from "@/features/admin/shared/api/admin-adapter-types";

export type SequencePresetRecord = SequencePresetAdapter;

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

function normalizeSequencePresetRecord(record: AdminAdapterRecord): SequencePresetAdapter {
  const id = readOptionalText(record.id);
  return {
    ...record,
    id,
    playbookId: readOptionalText(record.playbookId),
    status: readOptionalText(record.status),
    name: readOptionalText(record.name) ?? readOptionalText(record.presetName) ?? `Preset ${id ?? "unknown"}`,
    stepDefinitions: Array.isArray(record.stepDefinitions) ? record.stepDefinitions : []
  };
}

export function createSequencePresetsApi(request: ApiRequest) {
  return {
    list() {
      return request<AdminAdapterRecord[]>("/sequence-presets").then((rows) => rows.map(normalizeSequencePresetRecord));
    },
    get(sequencePresetId: string) {
      return request<AdminAdapterRecord>(`/sequence-presets/${sequencePresetId}`).then(normalizeSequencePresetRecord);
    },
    create(input: SequencePresetMutationInput) {
      return request<AdminAdapterRecord>("/sequence-presets", {
        method: "POST",
        body: input
      }).then(normalizeSequencePresetRecord);
    },
    update(sequencePresetId: string, input: Partial<SequencePresetMutationInput>) {
      return request<AdminAdapterRecord>(`/sequence-presets/${sequencePresetId}`, {
        method: "PATCH",
        body: input
      }).then(normalizeSequencePresetRecord);
    },
    approve(sequencePresetId: string) {
      return request<AdminAdapterRecord>(`/sequence-presets/${sequencePresetId}/approve`, {
        method: "POST"
      }).then(normalizeSequencePresetRecord);
    },
    delete(sequencePresetId: string) {
      return request<AdminAdapterRecord>(`/sequence-presets/${sequencePresetId}`, {
        method: "DELETE"
      });
    }
  };
}

