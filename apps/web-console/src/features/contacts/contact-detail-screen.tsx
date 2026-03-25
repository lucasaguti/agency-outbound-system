"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ProvenanceBlock } from "@/components/data-ops/provenance-block";
import { StatusBadge } from "@/components/data-ops/status-badge";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createContactsApi } from "@/features/contacts/api/contacts-api";
import { asArray, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { useApi } from "@/providers/api-provider";

export function ContactDetailScreen({
  contactId,
  accountBasePath
}: {
  contactId: string;
  accountBasePath: "/operator/accounts" | "/admin/accounts";
}) {
  const api = useApi();
  const contactsApi = useMemo(() => createContactsApi(api), [api]);
  const [record, setRecord] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRecord(await contactsApi.get(contactId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load contact detail");
    } finally {
      setLoading(false);
    }
  }, [contactsApi, contactId]);

  useEffect(() => {
    void load();
  }, [load]);

  const account = asObject(record?.account);
  const qualifications = asArray(record?.qualificationRecords);
  const suppressions = asArray(record?.suppressions);
  const threads = asArray(record?.threads);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Contact detail</h1>
      </header>
      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading contact detail…</p> : null}

      {!loading && record ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Core metadata</h2>
            <p style={{ margin: "4px 0" }}>
              <strong>Name:</strong> {`${asString(record.firstName, "")} ${asString(record.lastName, "")}`.trim() || "—"}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Email:</strong> {asString(record.email)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Buyer role:</strong> {asString(record.buyerRoleClassification)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Location / timezone:</strong> {asString(record.location)} / {asString(record.timezone)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Sendability:</strong> <StatusBadge status={asString(record.sendableStatus, "unknown")} />
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Personalization mode required:</strong> {asString(record.personalizationModeRequired)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Linked account:</strong>{" "}
              {account.id ? <Link href={`${accountBasePath}/${asString(account.id)}`}>{asString(account.accountName)}</Link> : "—"}
            </p>
          </article>

          <ProvenanceBlock value={record.sourceProvenance} />

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Qualification history</h2>
            {qualifications.length === 0 ? <p>No qualification history.</p> : null}
            {qualifications.length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {qualifications.map((q, index) => (
                  <li key={asString(q.id, `qualification-${index}`)}>
                    <StatusBadge status={asString(q.qualificationResult, "unknown")} /> · {asString(q.reviewReason, "no reason")} · {isoOrDash(q.createdAt)}
                  </li>
                ))}
              </ul>
            ) : null}
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Suppression records</h2>
            {suppressions.length === 0 ? <p>No suppression records.</p> : null}
            {suppressions.length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {suppressions.map((s, index) => (
                  <li key={asString(s.id, `suppression-${index}`)}>
                    {asString(s.scope)} · {asString(s.reason)} · active: {asString(String(Boolean(s.activeFlag)))} · {isoOrDash(s.createdAt)}
                  </li>
                ))}
              </ul>
            ) : null}
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Linked threads / handoffs</h2>
            {threads.length === 0 ? <p>No thread links available.</p> : null}
            {threads.length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {threads.map((thread, index) => {
                  const handoffs = asArray(thread.handoffs);
                  return (
                    <li key={asString(thread.id, `thread-${index}`)}>
                      <Link href={`/operator/threads/${asString(thread.id, "")}`}>Thread {asString(thread.id, "")}</Link> · campaign:{" "}
                      {asString(thread.campaignId)} · status: {asString(thread.threadStatus)} · handoffs: {handoffs.length}
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </article>
        </>
      ) : null}
    </section>
  );
}

