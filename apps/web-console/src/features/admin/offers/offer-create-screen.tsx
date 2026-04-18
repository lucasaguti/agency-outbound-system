"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createAdminCatalogApi } from "@/features/admin/catalog/api/admin-catalog-api";
import { createOffersApi } from "@/features/admin/offers/api/offers-api";
import { createAdminReferenceApi } from "@/features/admin/reference/api/admin-reference-api";
import { asArray, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";

const OFFER_TYPES = ["OUTCOME_BASED", "AUDIT", "ASSESSMENT", "RISK_REVERSAL", "PERFORMANCE_BASED", "INTRO_OFFER"] as const;

export function OfferCreateScreen() {
  const api = useApi();
  const offersApi = useMemo(() => createOffersApi(api), [api]);
  const catalogApi = useMemo(() => createAdminCatalogApi(api), [api]);
  const referenceApi = useMemo(() => createAdminReferenceApi(api), [api]);

  const [clients, setClients] = useState<Record<string, unknown>[]>([]);
  const [playbooks, setPlaybooks] = useState<Record<string, unknown>[]>([]);

  const [clientId, setClientId] = useState("");
  const [playbookId, setPlaybookId] = useState("");
  const [offerName, setOfferName] = useState("New Offer");
  const [offerType, setOfferType] = useState<(typeof OFFER_TYPES)[number]>("OUTCOME_BASED");
  const [targetOutcome, setTargetOutcome] = useState("");
  const [timeframe, setTimeframe] = useState("");
  const [mechanism, setMechanism] = useState("");
  const [differentiator, setDifferentiator] = useState("");
  const [primaryCta, setPrimaryCta] = useState("");
  const [primaryValueProposition, setPrimaryValueProposition] = useState("");
  const [riskReversalTerms, setRiskReversalTerms] = useState("");
  const [pricingModelSummary, setPricingModelSummary] = useState("");
  const [notes, setNotes] = useState("");
  const [proofPointsRaw, setProofPointsRaw] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [clientRows, playbookRows] = await Promise.all([referenceApi.listClients(), catalogApi.listPlaybooks()]);
      setClients(clientRows);
      setPlaybooks(playbookRows);
      if (!clientId && clientRows[0]) setClientId(asString(clientRows[0].id, ""));
      if (!playbookId && playbookRows[0]) setPlaybookId(asString(playbookRows[0].id, ""));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load offer dependencies");
    } finally {
      setLoading(false);
    }
  }, [catalogApi, referenceApi, clientId, playbookId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const created = await offersApi.create({
        clientId,
        playbookId,
        offerName,
        offerType,
        targetOutcome,
        timeframe: timeframe || undefined,
        mechanism,
        differentiator,
        primaryCta,
        primaryValueProposition,
        riskReversalTerms: riskReversalTerms || undefined,
        pricingModelSummary: pricingModelSummary || undefined,
        notes: notes || undefined,
        proofPoints: proofPointsRaw
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
      });
      setNotice(`Offer created: ${asString(created.id)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create offer");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Create offer</h1>
        <small>
          <Link href="/admin/offers">Back to offers</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading dependencies…</p> : null}

      {!loading ? (
        <form onSubmit={onSubmit} style={{ display: "grid", gap: 8, maxWidth: 760 }}>
          <label>
            Client
            <select value={clientId} onChange={(e) => setClientId(e.target.value)} required>
              <option value="">Select client</option>
              {asArray(clients).map((row, index) => (
                <option key={asString(row.id, `client-${index}`)} value={asString(row.id, "")}>
                  {asString(row.displayName)} ({asString(row.id)})
                </option>
              ))}
            </select>
          </label>
          <label>
            Playbook
            <select value={playbookId} onChange={(e) => setPlaybookId(e.target.value)} required>
              <option value="">Select playbook</option>
              {asArray(playbooks).map((row, index) => (
                <option key={asString(row.id, `playbook-${index}`)} value={asString(row.id, "")}>
                  {asString(row.playbookName)} ({asString(row.status)})
                </option>
              ))}
            </select>
            <small style={{ display: "block", marginTop: 4 }}>
              <Link href={playbookId ? `/admin/playbooks/${encodeURIComponent(playbookId)}` : "/admin/playbooks"}>Open playbook detail</Link>
            </small>
            {playbooks.length === 0 ? (
              <small style={{ display: "block", marginTop: 4, color: "#7f1d1d" }}>
                No playbooks found. Create a playbook before creating offers. <Link href="/admin/playbooks/new">Create playbook</Link>
              </small>
            ) : null}
          </label>
          <label>
            Offer name
            <input value={offerName} onChange={(e) => setOfferName(e.target.value)} required />
          </label>
          <label>
            Offer type
            <select value={offerType} onChange={(e) => setOfferType(e.target.value as (typeof OFFER_TYPES)[number])}>
              {OFFER_TYPES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label>
            Target outcome
            <input value={targetOutcome} onChange={(e) => setTargetOutcome(e.target.value)} required />
          </label>
          <label>
            Timeframe
            <input value={timeframe} onChange={(e) => setTimeframe(e.target.value)} />
          </label>
          <label>
            Mechanism
            <input value={mechanism} onChange={(e) => setMechanism(e.target.value)} required />
          </label>
          <label>
            Differentiator
            <input value={differentiator} onChange={(e) => setDifferentiator(e.target.value)} required />
          </label>
          <label>
            Primary CTA
            <input value={primaryCta} onChange={(e) => setPrimaryCta(e.target.value)} required />
          </label>
          <label>
            Primary value proposition
            <input value={primaryValueProposition} onChange={(e) => setPrimaryValueProposition(e.target.value)} required />
          </label>
          <label>
            Risk reversal terms
            <textarea value={riskReversalTerms} onChange={(e) => setRiskReversalTerms(e.target.value)} rows={2} />
          </label>
          <label>
            Pricing summary
            <textarea value={pricingModelSummary} onChange={(e) => setPricingModelSummary(e.target.value)} rows={2} />
          </label>
          <label>
            Proof points (one per line)
            <textarea value={proofPointsRaw} onChange={(e) => setProofPointsRaw(e.target.value)} rows={4} />
          </label>
          <label>
            Notes
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
          </label>
          <button type="submit" disabled={submitting}>
            {submitting ? "Creating…" : "Create offer"}
          </button>
        </form>
      ) : null}
    </section>
  );
}

