"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createOffersApi } from "@/features/admin/offers/api/offers-api";
import { asArray, asString } from "@/features/admin/shared/value-utils";
import { useApi } from "@/providers/api-provider";

type OfferRecord = Record<string, unknown>;

export function OffersListScreen() {
  const api = useApi();
  const offersApi = useMemo(() => createOffersApi(api), [api]);

  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setOffers(await offersApi.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load offers");
    } finally {
      setLoading(false);
    }
  }, [offersApi]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 style={{ margin: 0 }}>Offers</h1>
          <p style={{ marginTop: 6, marginBottom: 0 }}>Create and inspect offer readiness state with evidence.</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/admin/offers/new">New offer</Link>
          <button type="button" onClick={() => void load()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      <MutationStatus error={error} notice={null} onRetry={() => void load()} />
      {loading ? <p>Loading offers…</p> : null}
      {!loading && offers.length === 0 ? <p>No offers yet.</p> : null}

      {!loading && offers.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 920 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>Offer</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Type</th>
                <th style={{ textAlign: "left", padding: 8 }}>Readiness</th>
                <th style={{ textAlign: "left", padding: 8 }}>Evidence</th>
              </tr>
            </thead>
            <tbody>
              {asArray(offers).map((offer, index) => {
                const latest = asArray(offer.readinessReviews)[0] ?? {};
                return (
                  <tr key={asString(offer.id, `offer-${index}`)} style={{ borderTop: "1px solid #f3f4f6" }}>
                    <td style={{ padding: 8 }}>
                      <Link href={`/admin/offers/${asString(offer.id, "")}`}>{asString(offer.offerName)}</Link>
                    </td>
                    <td style={{ padding: 8 }}>{asString(offer.status)}</td>
                    <td style={{ padding: 8 }}>{asString(offer.offerType)}</td>
                    <td style={{ padding: 8 }}>{asString(latest.reviewStatus, "PENDING")}</td>
                    <td style={{ padding: 8 }}>
                      <div>offerId:{asString(offer.id)}</div>
                      <div>clientId:{asString(offer.clientId)}</div>
                      <div>reviewId:{asString(latest.id, "n/a")}</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

