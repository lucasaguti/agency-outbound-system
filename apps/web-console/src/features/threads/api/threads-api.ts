import type { ApiRequest } from "@/lib/api-client";

export type ThreadRecord = Record<string, unknown>;

export function createThreadsApi(request: ApiRequest) {
  return {
    listQueue() {
      return request<ThreadRecord[]>("/threads/queue");
    },
    get(threadId: string) {
      return request<ThreadRecord>(`/threads/${threadId}`);
    },
    takeover(threadId: string) {
      return request<ThreadRecord>(`/threads/${threadId}/takeover`, {
        method: "POST"
      });
    }
  };
}

