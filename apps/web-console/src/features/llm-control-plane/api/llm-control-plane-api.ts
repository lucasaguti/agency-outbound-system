import type { ApiRequest } from "@/lib/api-client";

export type LlmControlPlaneRuntimeRecord = {
  persisted: Record<string, unknown>;
  effective: Record<string, unknown> & {
    mode?: "mock" | "live" | "disabled";
    policy?: {
      allowedModes?: Array<"mock" | "live" | "disabled">;
      wiringReady?: boolean;
      policyCompliant?: boolean;
      productionLiveCompliant?: boolean;
      liveRequired?: boolean;
      summary?: string;
    };
  };
};

export type LlmUsageSummary = {
  window: Record<string, unknown>;
  executionsToday: number;
  executionsLastHour: number;
  tokenUsageToday: Record<string, number>;
  failuresByClass: Array<{ failureClass: string; count: number }>;
};

export function createLlmControlPlaneApi(request: ApiRequest) {
  return {
    getRuntimeSettings() {
      return request<LlmControlPlaneRuntimeRecord>("/admin/llm-assist/runtime-settings");
    },
    updateRuntimeSettings(input: Record<string, unknown>) {
      return request<LlmControlPlaneRuntimeRecord>("/admin/llm-assist/runtime-settings", {
        method: "PUT",
        body: input
      });
    },
    enable() {
      return request<LlmControlPlaneRuntimeRecord>("/admin/llm-assist/enable", { method: "POST", body: {} });
    },
    disable() {
      return request<LlmControlPlaneRuntimeRecord>("/admin/llm-assist/disable", { method: "POST", body: {} });
    },
    openKillSwitch() {
      return request<LlmControlPlaneRuntimeRecord>("/admin/llm-assist/kill-switch", { method: "POST", body: {} });
    },
    clearKillSwitch() {
      return request<LlmControlPlaneRuntimeRecord>("/admin/llm-assist/clear-kill-switch", { method: "POST", body: {} });
    },
    selectPromptVersion(promptVersion: string) {
      return request<LlmControlPlaneRuntimeRecord>("/admin/llm-assist/prompt-version/select", {
        method: "POST",
        body: { promptVersion }
      });
    },
    runPreflight() {
      return request<Record<string, unknown>>("/admin/llm-assist/run-preflight", { method: "POST", body: {} });
    },
    getHealth() {
      return request<Record<string, unknown>>("/admin/llm-assist/health");
    },
    getUsage() {
      return request<LlmUsageSummary>("/admin/llm-assist/usage");
    },
    listExecutions(limit = 20) {
      return request<Record<string, unknown>[]>(`/admin/llm-assist/executions?limit=${encodeURIComponent(String(limit))}`);
    }
  };
}

