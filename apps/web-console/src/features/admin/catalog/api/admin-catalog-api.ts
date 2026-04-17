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

export function createAdminCatalogApi(request: ApiRequest) {
  return {
    listPlaybooks() {
      return request<CatalogRecord[]>("/playbooks");
    },
    getPlaybook(playbookId: string) {
      return request<CatalogRecord>(`/playbooks/${playbookId}`);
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

