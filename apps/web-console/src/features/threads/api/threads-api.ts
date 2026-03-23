import type { ApiRequest } from "@/lib/api-client";

export type ThreadRecord = Record<string, unknown>;
export type ThreadQueueRecord = {
  id: string;
  replyId: string;
  threadId: string;
  campaignId: string;
  dueAt: string;
  startedAt: string;
  slaMinutes: number;
  msRemaining: number;
  reply: {
    id: string;
    timestamp: string;
    replyClassification?: string;
    priorityLevel?: "URGENT" | "HIGH" | "NORMAL" | string;
    takeoverStatus?: string;
  };
  thread: {
    id: string;
    threadStatus?: string;
    ownershipType?: string;
    replySlaStatus?: string | null;
    lastActivityAt?: string;
    assignedOperatorId?: string | null;
    account?: { id: string; accountName?: string };
    contact?: { id: string; firstName?: string; lastName?: string; email?: string };
    campaign?: { id: string; campaignName?: string };
    client?: { id: string; displayName?: string };
  };
};

export function createThreadsApi(request: ApiRequest) {
  return {
    listQueue() {
      return request<ThreadQueueRecord[]>("/threads/queue");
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

