import type { ApiRequest } from "@/lib/api-client";

export type SequenceEnrollmentRecord = Record<string, unknown>;

export type EnrollSequenceContactInput = {
  campaignId: string;
  contactId: string;
  sendingIdentityId: string;
  allowedSendDays?: string[];
  sendWindowLocalStart?: string;
  sendWindowLocalEnd?: string;
  recipientTimezone?: string;
};

export function createSequenceEnrollmentsApi(request: ApiRequest) {
  return {
    list(input?: {
      campaignId?: string;
      contactId?: string;
      status?: string;
      limit?: number;
    }) {
      const query = new URLSearchParams();
      if (input?.campaignId) query.set("campaignId", input.campaignId);
      if (input?.contactId) query.set("contactId", input.contactId);
      if (input?.status) query.set("status", input.status);
      if (typeof input?.limit === "number") query.set("limit", String(input.limit));
      const suffix = query.toString();
      return request<SequenceEnrollmentRecord[]>(`/sequence-enrollments${suffix ? `?${suffix}` : ""}`);
    },
    get(enrollmentId: string) {
      return request<SequenceEnrollmentRecord>(`/sequence-enrollments/${enrollmentId}`);
    },
    enroll(input: EnrollSequenceContactInput) {
      return request<Record<string, unknown>>("/sequence-enrollments/enroll", {
        method: "POST",
        body: input
      });
    },
    enqueueDueWork(input?: { reason?: string }) {
      return request<Record<string, unknown>>("/sequence-enrollments/enqueue-due-work", {
        method: "POST",
        body: input ?? {}
      });
    }
  };
}

