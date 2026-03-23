import type { ApiRequest } from "@/lib/api-client";

export type CatalogRecord = Record<string, unknown>;

export function createAdminCatalogApi(request: ApiRequest) {
  return {
    listPlaybooks() {
      return request<CatalogRecord[]>("/playbooks");
    },
    getPlaybook(playbookId: string) {
      return request<CatalogRecord>(`/playbooks/${playbookId}`);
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

