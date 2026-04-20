import type { ApiRequest } from "@/lib/api-client";

export type CatalogRecord = Record<string, unknown>;

export type PlaybookMutationInput = {
  name: string;
  slug: string;
  industryName: string;
  defaultHandoffType: string;
  description?: string;
  status?: "DRAFT" | "ACTIVE" | "ARCHIVED";
};

export type PlaybookVersionMutationInput = {
  playbookId: string;
  versionLabel: string;
  handoffType: string;
  qualificationRuleset?: Record<string, unknown>;
  exclusionRuleset?: Record<string, unknown>;
  sequenceRuleset?: Record<string, unknown>;
  replyTaxonomy?: Record<string, unknown>;
  reportingDefaults?: Record<string, unknown>;
  copyQaRuleset?: Record<string, unknown>;
  offerQaRuleset?: Record<string, unknown>;
  icpQaRuleset?: Record<string, unknown>;
  defaultSequencePresetId?: string;
  benchmarkProfileId?: string;
};

export function createAdminCatalogApi(request: ApiRequest) {
  function readOptionalText(value: unknown): string | undefined {
    return typeof value === "string" ? value : undefined;
  }

  function normalizePlaybookRecord(record: CatalogRecord): CatalogRecord {
    return {
      ...record,
      name: readOptionalText(record.name) ?? readOptionalText(record.playbookName),
      description: readOptionalText(record.description) ?? readOptionalText(record.notes)
    };
  }

  return {
    listPlaybooks() {
      return request<CatalogRecord[]>("/playbooks").then((rows) => rows.map(normalizePlaybookRecord));
    },
    getPlaybook(playbookId: string) {
      return request<CatalogRecord>(`/playbooks/${playbookId}`).then(normalizePlaybookRecord);
    },
    createPlaybook(input: PlaybookMutationInput) {
      return request<CatalogRecord>("/playbooks", {
        method: "POST",
        body: input
      });
    },
    updatePlaybook(playbookId: string, input: Partial<PlaybookMutationInput>) {
      return request<CatalogRecord>(`/playbooks/${playbookId}`, {
        method: "PATCH",
        body: input
      });
    },
    deletePlaybook(playbookId: string) {
      return request<CatalogRecord>(`/playbooks/${playbookId}`, {
        method: "DELETE"
      });
    },
    listPlaybookVersions(playbookId: string) {
      return request<CatalogRecord[]>(`/playbooks/${playbookId}/versions`);
    },
    createPlaybookVersion(input: PlaybookVersionMutationInput) {
      return request<CatalogRecord>("/playbooks/versions", {
        method: "POST",
        body: input
      });
    },
    updatePlaybookVersion(versionId: string, input: Partial<PlaybookVersionMutationInput>) {
      return request<CatalogRecord>(`/playbooks/versions/${versionId}`, {
        method: "PATCH",
        body: input
      });
    },
    approvePlaybookVersion(versionId: string) {
      return request<CatalogRecord>(`/playbooks/versions/${versionId}/approve`, {
        method: "POST"
      });
    },
    deprecatePlaybookVersion(versionId: string) {
      return request<CatalogRecord>(`/playbooks/versions/${versionId}/deprecate`, {
        method: "POST"
      });
    },
    listTemplates() {
      return request<CatalogRecord[]>("/templates");
    },
    listSequencePresets() {
      return request<CatalogRecord[]>("/sequence-presets");
    },
    listBenchmarks() {
      return request<CatalogRecord[]>("/benchmarks");
    }
  };
}

