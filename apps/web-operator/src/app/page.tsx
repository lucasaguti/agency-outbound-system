"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type QueueItem = {
  id: string;
  replyId: string;
  threadId: string;
  dueAt: string;
  msRemaining: number;
  thread: {
    campaign?: { campaignName?: string };
    account?: { accountName?: string };
    contact?: { firstName?: string; lastName?: string; email?: string };
    threadStatus?: string;
  };
};

type ThreadDetail = {
  id: string;
  threadStatus: string;
  ownershipType: string;
  contact?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    buyerRoleClassification?: string;
  };
  account?: { accountName?: string; geography?: string; industrySegment?: string };
  campaign?: {
    campaignName?: string;
    offerProfile?: { offerName?: string; primaryValueProposition?: string; primaryCta?: string };
  };
  messages: Array<{
    id: string;
    direction: string;
    messageType: string;
    subject: string;
    bodyRendered: string;
    timestamp: string;
    status: string;
  }>;
  handoffs: Array<{
    id: string;
    status: string;
    qualificationStatus: string;
    handoffType: string;
    notes?: string | null;
    clientVisibleFlag: boolean;
    updatedAt: string;
  }>;
};

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api";

export default function OperatorConsolePage() {
  const [token, setToken] = useState("");
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [thread, setThread] = useState<ThreadDetail | null>(null);
  const [manualSubject, setManualSubject] = useState("Re: Follow-up");
  const [manualBody, setManualBody] = useState("Thanks for the reply — happy to connect.");
  const [handoffType, setHandoffType] = useState("INTRO_CALL");
  const [handoffNotes, setHandoffNotes] = useState("Warm lead, requested scheduling options.");
  const [statusText, setStatusText] = useState("Load queue to begin");

  const authHeaders = useMemo(
    () => ({
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }),
    [token]
  );

  const loadQueue = useCallback(async () => {
    const response = await fetch(`${API_BASE}/threads/queue`, {
      headers: authHeaders,
      cache: "no-store"
    });
    if (!response.ok) {
      setStatusText(`Queue load failed: ${response.status}`);
      return;
    }
    const data = (await response.json()) as QueueItem[];
    setQueue(data);
    setStatusText(`Queue loaded: ${data.length} item(s)`);
    const firstQueueItem = data[0];
    if (!selectedThreadId && firstQueueItem) {
      setSelectedThreadId(firstQueueItem.threadId);
    }
  }, [authHeaders, selectedThreadId]);

  const loadThread = useCallback(
    async (threadId: string) => {
      const response = await fetch(`${API_BASE}/threads/${threadId}`, {
        headers: authHeaders,
        cache: "no-store"
      });
      if (!response.ok) {
        setStatusText(`Thread load failed: ${response.status}`);
        return;
      }
      const data = (await response.json()) as ThreadDetail;
      setThread(data);
      setStatusText(`Thread loaded: ${threadId}`);
    },
    [authHeaders]
  );

  useEffect(() => {
    if (!selectedThreadId) return;
    void loadThread(selectedThreadId);
  }, [selectedThreadId, loadThread]);

  const takeover = async () => {
    if (!selectedThreadId) return;
    const response = await fetch(`${API_BASE}/threads/${selectedThreadId}/takeover`, {
      method: "POST",
      headers: authHeaders
    });
    setStatusText(response.ok ? "Thread taken over" : `Takeover failed: ${response.status}`);
    if (response.ok) await loadThread(selectedThreadId);
  };

  const sendManual = async () => {
    if (!selectedThreadId) return;
    const response = await fetch(`${API_BASE}/messages/manual-send`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        threadId: selectedThreadId,
        subject: manualSubject,
        body: manualBody
      })
    });
    setStatusText(response.ok ? "Manual reply sent" : `Manual send failed: ${response.status}`);
    if (response.ok) await loadThread(selectedThreadId);
  };

  const createHandoff = async () => {
    if (!selectedThreadId) return;
    const response = await fetch(`${API_BASE}/handoffs`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        threadId: selectedThreadId,
        handoffType,
        notes: handoffNotes,
        qualificationStatus: "PENDING_REVIEW",
        clientVisibleFlag: true
      })
    });
    setStatusText(response.ok ? "Handoff created" : `Create handoff failed: ${response.status}`);
    if (response.ok) await loadThread(selectedThreadId);
  };

  const markHeld = async (handoffId: string) => {
    const response = await fetch(`${API_BASE}/handoffs/${handoffId}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ status: "HELD", heldAt: new Date().toISOString() })
    });
    setStatusText(response.ok ? "Handoff marked HELD" : `Handoff update failed: ${response.status}`);
    if (response.ok && selectedThreadId) await loadThread(selectedThreadId);
  };

  return (
    <main style={{ fontFamily: "sans-serif", padding: 16, display: "grid", gap: 16 }}>
      <h1>Operator Console (Step 13)</h1>

      <section style={{ border: "1px solid #ddd", padding: 12 }}>
        <h2>Auth</h2>
        <label style={{ display: "block", marginBottom: 8 }}>
          Bearer token
          <input
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder="Paste operator JWT"
            style={{ width: "100%", marginTop: 4 }}
          />
        </label>
        <button onClick={() => void loadQueue()}>Load reply queue</button>
        <p>{statusText}</p>
      </section>

      <section style={{ border: "1px solid #ddd", padding: 12 }}>
        <h2>Reply Queue</h2>
        <ul>
          {queue.map((item) => (
            <li key={item.id}>
              <button onClick={() => setSelectedThreadId(item.threadId)}>
                {item.thread?.contact?.firstName ?? "Unknown"} {item.thread?.contact?.lastName ?? ""} —{" "}
                {item.thread?.campaign?.campaignName ?? "Campaign"} — due {new Date(item.dueAt).toLocaleString()}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section style={{ border: "1px solid #ddd", padding: 12 }}>
        <h2>Thread Workspace</h2>
        {!thread ? (
          <p>Select a queue item</p>
        ) : (
          <>
            <p>
              <strong>Contact:</strong> {thread.contact?.firstName} {thread.contact?.lastName} ({thread.contact?.email})
            </p>
            <p>
              <strong>Account:</strong> {thread.account?.accountName} / {thread.account?.geography}
            </p>
            <p>
              <strong>Campaign:</strong> {thread.campaign?.campaignName} / Offer: {thread.campaign?.offerProfile?.offerName}
            </p>
            <p>
              <strong>Status:</strong> {thread.threadStatus} ({thread.ownershipType})
            </p>

            <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
              <button onClick={takeover}>Take ownership</button>
            </div>

            <h3>Messages</h3>
            <ul>
              {thread.messages.map((message) => (
                <li key={message.id}>
                  [{message.direction}] {message.subject} — {new Date(message.timestamp).toLocaleString()}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section style={{ border: "1px solid #ddd", padding: 12 }}>
        <h2>Manual Reply Composer</h2>
        <label style={{ display: "block", marginBottom: 8 }}>
          Subject
          <input value={manualSubject} onChange={(event) => setManualSubject(event.target.value)} style={{ width: "100%" }} />
        </label>
        <label style={{ display: "block", marginBottom: 8 }}>
          Body
          <textarea value={manualBody} onChange={(event) => setManualBody(event.target.value)} rows={4} style={{ width: "100%" }} />
        </label>
        <button onClick={sendManual}>Send manual reply</button>
      </section>

      <section style={{ border: "1px solid #ddd", padding: 12 }}>
        <h2>Handoff Workflow</h2>
        <label style={{ display: "block", marginBottom: 8 }}>
          Handoff type
          <input value={handoffType} onChange={(event) => setHandoffType(event.target.value)} style={{ width: "100%" }} />
        </label>
        <label style={{ display: "block", marginBottom: 8 }}>
          Notes
          <textarea value={handoffNotes} onChange={(event) => setHandoffNotes(event.target.value)} rows={3} style={{ width: "100%" }} />
        </label>
        <button onClick={createHandoff}>Create handoff</button>

        <h3>Existing handoffs</h3>
        <ul>
          {thread?.handoffs?.map((handoff) => (
            <li key={handoff.id}>
              {handoff.handoffType} — {handoff.status} — {handoff.qualificationStatus} — visible:
              {handoff.clientVisibleFlag ? "yes" : "no"}
              <button style={{ marginLeft: 8 }} onClick={() => void markHeld(handoff.id)}>
                Mark held
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
