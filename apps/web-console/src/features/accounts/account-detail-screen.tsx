"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ProvenanceBlock } from "@/components/data-ops/provenance-block";
import { StatusBadge } from "@/components/data-ops/status-badge";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createAccountsApi } from "@/features/accounts/api/accounts-api";
import { asArray, asBoolean, asObject, asString, isoOrDash } from "@/features/data-ops/shared/value-utils";
import { useApi } from "@/providers/api-provider";

export function AccountDetailScreen({
  accountId,
  contactsBasePath
}: {
  accountId: string;
  contactsBasePath: "/operator/contacts" | "/admin/contacts";
}) {
  const api = useApi();
  const accountsApi = useMemo(() => createAccountsApi(api), [api]);
  const [record, setRecord] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRecord(await accountsApi.get(accountId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load account detail");
    } finally {
      setLoading(false);
    }
  }, [accountsApi, accountId]);

  useEffect(() => {
    void load();
  }, [load]);

  const contacts = asArray(record?.contacts);
  const threads = asArray(record?.threads);
  const initialCampaign = asObject(record?.initialCampaign);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Account detail</h1>
      </header>
      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading account detail…</p> : null}

      {!loading && record ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Account metadata</h2>
            <p style={{ margin: "4px 0" }}>
              <strong>Name:</strong> {asString(record.accountName)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Domain:</strong> {asString(record.websiteOrDomain)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Geography:</strong> {asString(record.geography)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Type / segment:</strong> {asString(record.accountType)} / {asString(record.industrySegment)}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Fit status:</strong> <StatusBadge status={asString(record.fitStatus, "unknown")} />
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>High-value:</strong> {asBoolean(record.highValueAccountFlag) ? "yes" : "no"}
            </p>
            <p style={{ margin: "4px 0" }}>
              <strong>Initial campaign:</strong> {initialCampaign.id ? asString(initialCampaign.campaignName) : "—"}
            </p>
          </article>

          <ProvenanceBlock value={record.sourceProvenance} />

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Linked contacts</h2>
            {contacts.length === 0 ? <p>No contacts linked.</p> : null}
            {contacts.length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {contacts.map((contact, index) => (
                  <li key={asString(contact.id, `contact-${index}`)}>
                    <Link href={`${contactsBasePath}/${asString(contact.id, "")}`}>{asString(contact.firstName, "")} {asString(contact.lastName, "")}</Link> · {asString(contact.email)} · <StatusBadge status={asString(contact.sendableStatus, "unknown")} />
                  </li>
                ))}
              </ul>
            ) : null}
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Threads / handoffs</h2>
            {threads.length === 0 ? <p>No thread activity yet.</p> : null}
            {threads.length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {threads.map((thread, index) => {
                  const handoffs = asArray(thread.handoffs);
                  return (
                    <li key={asString(thread.id, `thread-${index}`)}>
                      <Link href={`/operator/threads/${asString(thread.id, "")}`}>Thread {asString(thread.id, "")}</Link> · status {asString(thread.threadStatus)} · handoffs {handoffs.length} · updated {isoOrDash(thread.updatedAt)}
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

