import type { ApiRequest } from "@/lib/api-client";

export type ReplySlaRecord = Record<string, unknown>;

export function createRepliesApi(request: ApiRequest) {
  return {
    listSlaQueue() {
      return request<ReplySlaRecord[]>("/reply-sla/queue");
    },
    refreshBreaches() {
      return request<Record<string, unknown>>("/reply-sla/refresh-breaches", { method: "POST" });
    },
    manualReclassify(input: { replyId: string; classification: string }) {
      return request<Record<string, unknown>>("/replies/manual-reclassify", {
        method: "POST",
        body: input
      });
    }
  };
}

