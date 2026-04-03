"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DependencyListCard } from "@/components/detail/DependencyListCard";
import { DetailPageHeader } from "@/components/detail/DetailPageHeader";
import { NextActionPanel } from "@/components/detail/NextActionPanel";
import { RelatedObjectsPanel } from "@/components/detail/RelatedObjectsPanel";
import { ActionTimeline } from "@/components/observability/action-timeline";
import { getMutationEvidence, type MutationEvidence } from "@/components/observability/evidence-utils";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { useApi } from "@/providers/api-provider";
import { createHandoffsApi } from "@/features/handoffs/api/handoffs-api";
import { createObservabilityApi, type TimelineEventRecord } from "@/features/observability/api/observability-api";
import { createThreadsApi } from "@/features/threads/api/threads-api";
import { ManualReplyForm } from "@/features/operator/manual-reply/manual-reply-form";
import { CreateHandoffForm, UpdateHandoffForm } from "@/features/operator/handoffs/handoff-forms";
import { SuppressionForm } from "@/features/operator/suppressions/suppression-form";

type ThreadDetail = Record<string, unknown>;
type HandoffRecord = Record<string, unknown>;
type SuppressionRecord = Record<string, unknown>;

function getString(value: unknown, fallback = "—"): string {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

function getObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function getArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
}

export function ThreadDetailScreen({ threadId }: { threadId: string }) {
  const api = useApi();
  const threadsApi = useMemo(() => createThreadsApi(api), [api]);
  const handoffsApi = useMemo(() => createHandoffsApi(api), [api]);
  const observabilityApi = useMemo(() => createObservabilityApi(api), [api]);

  const [detail, setDetail] = useState<ThreadDetail | null>(null);
  const [handoffs, setHandoffs] = useState<HandoffRecord[]>([]);
  const [suppressionResult, setSuppressionResult] = useState<SuppressionRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [guidance, setGuidance] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<MutationEvidence | null>(null);
  const [timeline, setTimeline] = useState<TimelineEventRecord[]>([]);
  const [timelineError, setTimelineError] = useState<string | null>(null);

  const [takingOver, setTakingOver] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [creatingHandoff, setCreatingHandoff] = useState(false);
  const [updatingHandoff, setUpdatingHandoff] = useState(false);
  const [creatingSuppression, setCreatingSuppression] = useState(false);

  const [selectedHandoffId, setSelectedHandoffId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [thread, handoffRows] = await Promise.all([
        threadsApi.get(threadId),
        handoffsApi.listForThread(threadId)
      ]);
      setDetail(thread);
      setHandoffs(handoffRows);
      if (!selectedHandoffId && handoffRows[0] && typeof handoffRows[0].id === "string") {
        setSelectedHandoffId(handoffRows[0].id);
      }
      const timelineRows = await observabilityApi.timeline({
        entityType: "thread",
        entityId: threadId,
        limit: 25
      });
      setTimeline(timelineRows);
      setTimelineError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load thread detail");
      setTimelineError(err instanceof Error ? err.message : "Failed to load action timeline");
    } finally {
      setLoading(false);
    }
  }, [threadsApi, handoffsApi, observabilityApi, threadId, selectedHandoffId]);

  useEffect(() => {
    void load();
  }, [load]);

  const contact = getObject(detail?.contact);
  const account = getObject(detail?.account);
  const campaign = getObject(detail?.campaign);
  const messages = getArray(detail?.messages);
  const replies = getArray(detail?.replies);
  const assignedOperator = getObject(detail?.assignedOperator);

  async function runMutation<T>(action: () => Promise<T>, successMessage: string) {
    setNotice(null);
    setError(null);
    setGuidance(null);
    setEvidence(null);
    try {
      const result = await action();
      setNotice(successMessage);
      setGuidance("Action accepted. Verify timeline and evidence IDs below if downstream state is still converging.");
      setEvidence(getMutationEvidence(result));
      await load();
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Mutation failed");
      setGuidance("Request failed or dependency is degraded. Retry after checking health status and request evidence.");
      setEvidence(getMutationEvidence(undefined, err));
      return null;
    }
  }

  async function onTakeover() {
    if (takingOver) return;
    setTakingOver(true);
    await runMutation(() => threadsApi.takeover(threadId), "Thread takeover completed.");
    setTakingOver(false);
  }

  async function sendManualReply(input: { subject: string; body: string }) {
    if (sendingReply) return;
    setSendingReply(true);
    await runMutation(
      () =>
        api<Record<string, unknown>>("/messages/manual-send", {
          method: "POST",
          body: {
            threadId,
            subject: input.subject,
            body: input.body
          }
        }),
      "Manual reply sent. Timeline and SLA should now reflect the update."
    );
    setSendingReply(false);
  }

  async function createHandoff(input: { handoffType: string; qualificationStatus: string; notes?: string }) {
    if (creatingHandoff) return;
    setCreatingHandoff(true);
    const created = await runMutation(
      () =>
        handoffsApi.create({
          threadId,
          handoffType: input.handoffType,
          qualificationStatus: input.qualificationStatus,
          notes: input.notes,
          clientVisibleFlag: true
        }),
      "Handoff created."
    );
    if (created && typeof created.id === "string") {
      setSelectedHandoffId(created.id);
    }
    setCreatingHandoff(false);
  }

  async function updateHandoff(input: { handoffId: string; status: string }) {
    if (!input.handoffId || updatingHandoff) return;
    setUpdatingHandoff(true);
    await runMutation(
      () =>
        handoffsApi.update(input.handoffId, {
          status: input.status
        }),
      "Handoff status updated."
    );
    setUpdatingHandoff(false);
  }

  async function createSuppression(input: { scope: "CLIENT" | "CAMPAIGN"; reason: string }) {
    if (creatingSuppression) return;
    setCreatingSuppression(true);

    const contactId = typeof contact.id === "string" ? contact.id : undefined;
    const campaignId = typeof campaign.id === "string" ? campaign.id : undefined;
    const clientId = typeof getObject(detail?.client).id === "string" ? (getObject(detail?.client).id as string) : undefined;

    const created = await runMutation(
      () =>
        api<SuppressionRecord>("/suppressions", {
          method: "POST",
          body: {
            scope: input.scope,
            reason: input.reason,
            contactId,
            campaignId: input.scope === "CAMPAIGN" ? campaignId : undefined,
            clientId: input.scope === "CLIENT" ? clientId : undefined,
            sourceThreadId: threadId
          }
        }),
      "Suppression created. Eligibility-impacting change recorded."
    );

    if (created) {
      setSuppressionResult(created);
    }

    setCreatingSuppression(false);
  }

  const suppressionPrefillQuery = new URLSearchParams({
    scope: "CAMPAIGN",
    reason: "COOLDOWN",
    sourceThreadId: threadId,
    campaignId: typeof campaign.id === "string" ? campaign.id : "",
    clientId: typeof getObject(detail?.client).id === "string" ? (getObject(detail?.client).id as string) : "",
    contactId: typeof contact.id === "string" ? contact.id : "",
    email: typeof contact.email === "string" ? contact.email : ""
  });
  const adminCreateSuppressionHref = `/admin/suppressions/new?${suppressionPrefillQuery.toString()}`;
  const adminSuppressionDetailHref =
    suppressionResult && typeof suppressionResult.id === "string"
      ? `/admin/suppressions/${encodeURIComponent(String(suppressionResult.id))}`
      : null;

  const threadStatus = getString(detail?.threadStatus, "UNKNOWN");
  const nextAction =
    threadStatus === "OPEN"
      ? {
          label: "Send manual reply",
          reason: "Open thread state requires direct operator response handling.",
          href: "#manual-reply",
          blocked: false
        }
      : {
          label: "Review handoff status",
          reason: "Non-open thread should be advanced through handoff or suppression workflows.",
          href: "#handoff-status",
          blocked: false
        };

  const relatedObjects = [
    { type: "Campaign", label: getString(campaign.campaignName, "Campaign"), href: "/operator/reply-sla/queue", status: getString(campaign.id, "n/a") },
    { type: "Contact", label: `${getString(contact.firstName, "")}`.trim() || getString(contact.email, "Contact"), href: "/operator/contacts", status: getString(contact.id, "n/a") },
    { type: "Account", label: getString(account.accountName, "Account"), href: "/operator/accounts", status: getString(account.id, "n/a") },
    { type: "Suppression", label: "Suppression controls", href: adminCreateSuppressionHref, status: suppressionResult ? "Created in session" : "Not created" }
  ];

  const dependencyItems = [
    {
      id: "assigned-operator",
      label: "Operator ownership",
      status: assignedOperator.email ? ("ok" as const) : ("warn" as const),
      details: assignedOperator.email ? `Assigned to ${getString(assignedOperator.email)}` : "Thread is not assigned",
      href: "#takeover"
    },
    {
      id: "sla",
      label: "SLA state",
      status: getString(detail?.replySlaStatus).toUpperCase().includes("BREACH") ? ("blocked" as const) : ("warn" as const),
      details: getString(detail?.replySlaStatus, "none"),
      href: "#replies-sla"
    },
    {
      id: "handoffs",
      label: "Handoff records",
      status: handoffs.length > 0 ? ("ok" as const) : ("info" as const),
      details: `${handoffs.length} handoff record(s)`,
      href: "#handoff-status"
    }
  ];

  return (
    <section style={{ display: "grid", gap: 14 }}>
      <DetailPageHeader
        title={`Thread ${threadId}`}
        objectLabel="Thread"
        statuses={[threadStatus, `SLA:${getString(detail?.replySlaStatus, "none")}`]}
        parentContext={[{ label: "threadId", value: threadId, href: "/operator/reply-sla/queue" }]}
        primaryAction={<Link href="#manual-reply">Manual reply</Link>}
        secondaryActions={<Link href="/operator/reply-sla/queue">Back to queue</Link>}
        metadata={[
          { label: "Ownership", value: getString(detail?.ownershipType, "n/a") },
          { label: "Assigned", value: getString(assignedOperator.email, "Unassigned") },
          { label: "Last activity", value: getString(detail?.lastActivityAt, "n/a") }
        ]}
      />

      {loading ? <p>Loading thread…</p> : null}
      <MutationStatus error={error} notice={notice} onRetry={() => void load()} guidance={guidance} evidence={evidence} />

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
        <NextActionPanel
          primary={nextAction}
          secondary={[
            { label: "Create handoff", href: "#create-handoff" },
            { label: "Create suppression", href: "#create-suppression" }
          ]}
          emptyLabel="No immediate next action available."
        />
        <RelatedObjectsPanel title="Related objects" items={relatedObjects} emptyLabel="No related objects available." />
        <DependencyListCard title="Dependencies" items={dependencyItems} emptyLabel="No dependency records available." />
      </div>

      {!loading && detail ? (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(240px,1fr))", gap: 12 }}>
            <article id="takeover" style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
              <h2 style={{ marginTop: 0 }}>Context</h2>
              <div>Client: {getString(getObject(detail.client).displayName)}</div>
              <div>Campaign: {getString(campaign.campaignName)}</div>
              <div>Account: {getString(account.accountName)}</div>
              <div>Contact: {getString(contact.firstName)} {getString(contact.lastName, "")}</div>
              <div>Email: {getString(contact.email)}</div>
              <div>Thread status: {getString(detail.threadStatus)}</div>
              <div>Ownership: {getString(detail.ownershipType)}</div>
              <div>SLA: {getString(detail.replySlaStatus, "none")}</div>
              <div>Assigned operator: {getString(assignedOperator.email, "Unassigned")}</div>
            </article>

            <article style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
              <h2 style={{ marginTop: 0 }}>Takeover</h2>
              <p>Claim this thread for deterministic operator ownership.</p>
              <button type="button" disabled={takingOver} onClick={() => void onTakeover()}>
                {takingOver ? "Taking over…" : "Take over thread"}
              </button>
            </article>
          </div>

          <article id="replies-sla" style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
            <h2 style={{ marginTop: 0 }}>Message timeline</h2>
            {messages.length === 0 ? <p>No messages.</p> : null}
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {messages.map((message) => (
                <li key={String(message.id)}>
                  <strong>{getString(message.direction)}</strong> · {getString(message.subject)} · {getString(message.status)} ·
                  {" "}{getString(message.timestamp)} · messageId:{getString(message.id)} · provider:{getString(message.providerMessageId, "n/a")}
                </li>
              ))}
            </ul>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
            <h2 style={{ marginTop: 0 }}>Replies and SLA evidence</h2>
            {replies.length === 0 ? <p>No replies.</p> : null}
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {replies.map((reply) => {
                const sla = getObject(reply.replySlaRecord);
                return (
                  <li key={String(reply.id)}>
                    replyId:{getString(reply.id)} · class:{getString(reply.replyClassification)} · priority:{getString(reply.priorityLevel)} ·
                    takeover:{getString(reply.takeoverStatus)} · slaStatus:{getString(sla.status, "n/a")} · dueAt:{getString(sla.dueAt, "n/a")}
                  </li>
                );
              })}
            </ul>
          </article>

          {timelineError ? <p style={{ margin: 0, color: "#92400e" }}>Timeline note: {timelineError}</p> : null}
          <ActionTimeline title="Action timeline" events={timeline} emptyMessage="No thread events recorded yet." />

          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(260px,1fr))", gap: 12 }}>
            <article id="manual-reply" style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
              <h2 style={{ marginTop: 0 }}>Manual reply</h2>
              <ManualReplyForm
                disabled={sendingReply}
                onSubmit={async ({ subject, body }) => sendManualReply({ subject, body })}
              />
            </article>

            <article id="create-handoff" style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
              <h2 style={{ marginTop: 0 }}>Create handoff</h2>
              <CreateHandoffForm
                disabled={creatingHandoff}
                onSubmit={async ({ handoffType, qualificationStatus, notes }) =>
                  createHandoff({ handoffType, qualificationStatus, notes })
                }
              />
            </article>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(260px,1fr))", gap: 12 }}>
            <article id="handoff-status" style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
              <h2 style={{ marginTop: 0 }}>Update handoff status</h2>
              <UpdateHandoffForm
                disabled={updatingHandoff}
                selected={selectedHandoffId}
                onSelectedChange={setSelectedHandoffId}
                options={handoffs.map((handoff) => ({
                  id: String(handoff.id),
                  status: typeof handoff.status === "string" ? handoff.status : undefined
                }))}
                onSubmit={async ({ handoffId, status }) => updateHandoff({ handoffId, status })}
              />
            </article>

            <article id="create-suppression" style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 10 }}>
              <h2 style={{ marginTop: 0 }}>Create suppression</h2>
              <small>
                Canonical suppression management: <Link href={adminCreateSuppressionHref}>open prefilled suppression surface</Link>
              </small>
              <SuppressionForm
                disabled={creatingSuppression}
                onSubmit={async ({ scope, reason }) => createSuppression({ scope, reason })}
              />
              {suppressionResult ? (
                <div style={{ marginTop: 10, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: 8 }}>
                  <div>suppressionId: {getString(suppressionResult.id)}</div>
                  <div>scope: {getString(suppressionResult.scope)}</div>
                  <div>reason: {getString(suppressionResult.reason)}</div>
                  <div>activeFlag: {String(Boolean(suppressionResult.activeFlag))}</div>
                  {adminSuppressionDetailHref ? <Link href={adminSuppressionDetailHref}>Open suppression detail</Link> : null}
                </div>
              ) : null}
            </article>
          </div>
        </>
      ) : null}
    </section>
  );
}

