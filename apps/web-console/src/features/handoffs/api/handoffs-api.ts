import type { ApiRequest } from "@/lib/api-client";

export type HandoffRecord = Record<string, unknown>;

export function createHandoffsApi(request: ApiRequest) {
  return {
    listForThread(threadId: string) {
      return request<HandoffRecord[]>(`/handoffs/thread/${threadId}`);
    },
    create(input: {
      threadId: string;
      handoffType: string;
      sourceReplyId?: string;
      notes?: string;
      qualificationStatus?: string;
      clientVisibleFlag?: boolean;
    }) {
      return request<HandoffRecord>("/handoffs", {
        method: "POST",
        body: input
      });
    },
    update(
      handoffId: string,
      input: {
        status?: string;
        qualificationStatus?: string;
        scheduledAt?: string;
        heldAt?: string;
        disqualificationReason?: string;
        notes?: string;
        clientVisibleFlag?: boolean;
      }
    ) {
      return request<HandoffRecord>(`/handoffs/${handoffId}`, {
        method: "PATCH",
        body: input
      });
    }
  };
}

