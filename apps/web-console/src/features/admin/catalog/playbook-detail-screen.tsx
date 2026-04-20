"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createAdminCatalogApi } from "@/features/admin/catalog/api/admin-catalog-api";
import { createOffersApi } from "@/features/admin/offers/api/offers-api";
import { createAdminReferenceApi } from "@/features/admin/reference/api/admin-reference-api";
import { asArray, asString } from "@/features/admin/shared/value-utils";
import { createCampaignsApi } from "@/features/campaigns/api/campaigns-api";
import { ApiError } from "@/lib/errors/api-error";
import { useApi } from "@/providers/api-provider";

type CatalogRecord = Record<string, unknown>;

function isImmutabilityGuardrailError(err: unknown): boolean {
  const message =
    err instanceof ApiError
      ? `${err.message} ${JSON.stringify(err.details ?? {})}`
      : err instanceof Error
        ? err.message
        : "";
  const normalized = message.toLowerCase();
  return normalized.includes("immutable") && normalized.includes("active campaign");
}

export function PlaybookDetailScreen({ playbookId }: { playbookId: string }) {
  const api = useApi();
  const router = useRouter();
  const catalogApi = useMemo(() => createAdminCatalogApi(api), [api]);
  const offersApi = useMemo(() => createOffersApi(api), [api]);
  const campaignsApi = useMemo(() => createCampaignsApi(api), [api]);
  const referenceApi = useMemo(() => createAdminReferenceApi(api), [api]);

  const [playbook, setPlaybook] = useState<CatalogRecord | null>(null);
  const [versions, setVersions] = useState<CatalogRecord[]>([]);
  const [templateCount, setTemplateCount] = useState(0);
  const [presetCount, setPresetCount] = useState(0);
  const [offerCount, setOfferCount] = useState(0);
  const [campaignCount, setCampaignCount] = useState(0);
  const [activeCampaignCount, setActiveCampaignCount] = useState(0);
  const [clientCount, setClientCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [immutabilityWarning, setImmutabilityWarning] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [detail, versionRows, templates, presets, offers, campaigns, clients] = await Promise.all([
        catalogApi.getPlaybook(playbookId),
        catalogApi.listPlaybookVersions(playbookId),
        catalogApi.listTemplates(),
        catalogApi.listSequencePresets(),
        offersApi.list(),
        campaignsApi.list(),
        referenceApi.listClients()
      ]);

      const versionIds = new Set(versionRows.map((entry) => asString(entry.id, "")).filter(Boolean));
      const campaignsForPlaybook = campaigns.filter((entry) => versionIds.has(asString(entry.playbookVersionId, "")));

      setPlaybook(detail);
      setVersions(versionRows);
      setTemplateCount(templates.filter((entry) => asString(entry.playbookId, "") === playbookId).length);
      setPresetCount(presets.filter((entry) => asString(entry.playbookId, "") === playbookId).length);
      setOfferCount(offers.filter((entry) => asString(entry.playbookId, "") === playbookId).length);
      setCampaignCount(campaignsForPlaybook.length);
      setActiveCampaignCount(campaignsForPlaybook.filter((entry) => asString(entry.status, "") === "ACTIVE").length);
      setClientCount(clients.filter((entry) => asString(entry.industryPlaybookId, "") === playbookId).length);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load playbook detail");
    } finally {
      setLoading(false);
    }
  }, [campaignsApi, catalogApi, offersApi, playbookId, referenceApi]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onDelete() {
    if (mutating) return;
    if (!window.confirm("Delete this playbook? This action cannot be undone.")) return;

    setMutating(true);
    setError(null);
    setNotice(null);
    try {
      await catalogApi.deletePlaybook(playbookId);
      router.push("/admin/playbooks?notice=playbook-deleted");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete playbook");
    } finally {
      setMutating(false);
    }
  }

  async function runVersionLifecycleAction(input: {
    versionId: string;
    actionLabel: string;
    confirmationText: string;
    run: () => Promise<unknown>;
  }) {
    if (mutating) return;
    if (!window.confirm(input.confirmationText)) return;

    setMutating(true);
    setError(null);
    setNotice(null);
    setImmutabilityWarning(null);
    try {
      await input.run();
      setNotice(`${input.actionLabel} completed for version ${input.versionId}.`);
      await load();
    } catch (err) {
      if (isImmutabilityGuardrailError(err)) {
        setImmutabilityWarning("This playbook version is immutable while referenced by active campaigns.");
      }
      setError(err instanceof Error ? err.message : `Failed to ${input.actionLabel.toLowerCase()} playbook version`);
    } finally {
      setMutating(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Playbook detail</h1>
        <small>
          playbookId: {playbookId} · <Link href="/admin/playbooks">Back to catalog</Link>
        </small>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void load()} />
      {loading ? <p>Loading playbook…</p> : null}

      {!loading && playbook ? (
        <>
          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0 }}>Playbook</h2>
            <div>name: {asString(playbook.name)}</div>
            <div>status: {asString(playbook.status)}</div>
            <div>industry: {asString(playbook.industryName, "(none)")}</div>
            <div>default handoff type: {asString(playbook.defaultHandoffType, "(none)")}</div>
            <div>description: {asString(playbook.description, "(none)")}</div>
            <div>createdAt: {asString(playbook.createdAt)}</div>
            <div>updatedAt: {asString(playbook.updatedAt)}</div>
            <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Link href={`/admin/playbooks/${encodeURIComponent(playbookId)}/edit`}>Edit playbook</Link>
              <button
                type="button"
                onClick={() => void onDelete()}
                disabled={mutating || loading}
                style={{ padding: 0, border: "none", background: "transparent", color: "#991b1b", cursor: "pointer" }}
              >
                Delete playbook
              </button>
            </div>
          </article>

          <article style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <h2 style={{ marginTop: 0, marginBottom: 6 }}>Related object usage</h2>
            <div style={{ display: "grid", gap: 6 }}>
              <div>
                Templates: {templateCount} · <Link href="/admin/templates">Open templates</Link>
              </div>
              <div>
                Sequence presets: {presetCount} · <Link href="/admin/sequence-presets">Open sequence presets</Link>
              </div>
              <div>
                Offers: {offerCount} · <Link href="/admin/offers">Open offers</Link>
              </div>
              <div>
                Campaigns linked by playbook versions: {campaignCount} (active: {activeCampaignCount}) · <Link href="/admin/campaigns">Open campaigns</Link>
              </div>
              <div>
                Clients with industry playbook linkage: {clientCount} · <Link href="/admin/clients">Open clients</Link>
              </div>
            </div>

            <div style={{ marginTop: 10, display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href={`/admin/templates/new?playbookId=${encodeURIComponent(playbookId)}`}>Create template for this playbook</Link>
              <Link href={`/admin/sequence-presets/new?playbookId=${encodeURIComponent(playbookId)}`}>Create sequence preset for this playbook</Link>
              <Link href={`/admin/offers/new?playbookId=${encodeURIComponent(playbookId)}`}>Create offer for this playbook</Link>
              <Link href={`/admin/campaigns/new?playbookId=${encodeURIComponent(playbookId)}`}>Create campaign from this playbook</Link>
            </div>

            <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Link href={`/admin/playbooks/${encodeURIComponent(playbookId)}#step107-version-management`}>Version management</Link>
            </div>
          </article>

          {immutabilityWarning ? (
            <article style={{ border: "1px solid #fca5a5", background: "#fef2f2", borderRadius: 10, padding: 10 }}>
              <strong>Immutability guardrail</strong>
              <p style={{ marginBottom: 0 }}>{immutabilityWarning}</p>
            </article>
          ) : null}

          <article id="step107-version-management" style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12 }}>
            <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <h2 style={{ marginTop: 0, marginBottom: 0 }}>Versions ({versions.length})</h2>
              <Link href={`/admin/playbooks/${encodeURIComponent(playbookId)}/versions/new`}>Create version</Link>
            </header>
            {versions.length === 0 ? <p>No versions.</p> : null}
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {asArray(versions).map((version, index) => (
                <li key={asString(version.id, `version-${index}`)}>
                  {asString(version.versionLabel, asString(version.versionTag, "(no label)"))} · status:{asString(version.status)} · id:
                  {asString(version.id)} · created:{asString(version.createdAt, "n/a")} · updated:{asString(version.updatedAt, "n/a")}
                  <div style={{ display: "inline-flex", gap: 8, marginLeft: 8 }}>
                    <Link
                      href={`/admin/playbooks/${encodeURIComponent(playbookId)}/versions/${encodeURIComponent(asString(version.id, ""))}/edit`}
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        void runVersionLifecycleAction({
                          versionId: asString(version.id, ""),
                          actionLabel: "Approve",
                          confirmationText: "Approve this playbook version?",
                          run: () => catalogApi.approvePlaybookVersion(asString(version.id, ""))
                        })
                      }
                      disabled={mutating || loading}
                      style={{ padding: 0, border: "none", background: "transparent", color: "#0f172a", cursor: "pointer" }}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void runVersionLifecycleAction({
                          versionId: asString(version.id, ""),
                          actionLabel: "Deprecate",
                          confirmationText: "Deprecate this playbook version?",
                          run: () => catalogApi.deprecatePlaybookVersion(asString(version.id, ""))
                        })
                      }
                      disabled={mutating || loading}
                      style={{ padding: 0, border: "none", background: "transparent", color: "#991b1b", cursor: "pointer" }}
                    >
                      Deprecate
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </article>
        </>
      ) : null}
    </section>
  );
}

