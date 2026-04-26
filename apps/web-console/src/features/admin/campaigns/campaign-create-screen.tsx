"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { MutationStatus } from "@/components/workflow/mutation-status";
import { createAdminCatalogApi } from "@/features/admin/catalog/api/admin-catalog-api";
import { createOffersApi } from "@/features/admin/offers/api/offers-api";
import { createAdminReferenceApi } from "@/features/admin/reference/api/admin-reference-api";
import { asArray, asString } from "@/features/admin/shared/value-utils";
import { createCampaignsApi } from "@/features/campaigns/api/campaigns-api";
import { useApi } from "@/providers/api-provider";
import { useSession } from "@/providers/session-provider";

const PERSONALIZATION_MODES = ["MINIMAL", "LIGHT", "DEEP"] as const;
const CAMPAIGN_TYPES = ["BUSINESS", "AGENCY"] as const;

export function CampaignCreateScreen() {
  const searchParams = useSearchParams();
  const api = useApi();
  const { session } = useSession();
  const campaignsApi = useMemo(() => createCampaignsApi(api), [api]);
  const offersApi = useMemo(() => createOffersApi(api), [api]);
  const catalogApi = useMemo(() => createAdminCatalogApi(api), [api]);
  const referenceApi = useMemo(() => createAdminReferenceApi(api), [api]);

  const [clients, setClients] = useState<Record<string, unknown>[]>([]);
  const [profiles, setProfiles] = useState<Record<string, unknown>[]>([]);
  const [offers, setOffers] = useState<Record<string, unknown>[]>([]);
  const [playbooks, setPlaybooks] = useState<Record<string, unknown>[]>([]);
  const [versions, setVersions] = useState<Record<string, unknown>[]>([]);
  const [presets, setPresets] = useState<Record<string, unknown>[]>([]);
  const [hasApprovedVersion, setHasApprovedVersion] = useState(true);

  const [clientId, setClientId] = useState("");
  const [clientProfileId, setClientProfileId] = useState("");
  const [offerProfileId, setOfferProfileId] = useState("");
  const [playbookId, setPlaybookId] = useState("");
  const [playbookVersionId, setPlaybookVersionId] = useState("");
  const [sequencePresetId, setSequencePresetId] = useState("");

  const [campaignName, setCampaignName] = useState("New Campaign");
  const [campaignType, setCampaignType] = useState<(typeof CAMPAIGN_TYPES)[number]>("AGENCY");
  const [icpSummary, setIcpSummary] = useState("");
  const [handoffType, setHandoffType] = useState("CALL");
  const [personalizationMode, setPersonalizationMode] = useState<(typeof PERSONALIZATION_MODES)[number]>("MINIMAL");
  const [launchHypothesis, setLaunchHypothesis] = useState("");
  const [successMetricDefinition, setSuccessMetricDefinition] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [createdCampaignId, setCreatedCampaignId] = useState<string | null>(null);
  const [showBusinessAdvancedOverrides, setShowBusinessAdvancedOverrides] = useState(false);

  const returnTo = searchParams.get("returnTo");
  const returnStage = searchParams.get("stage");
  const ownershipAccountType = session?.ownershipAccountType;
  const allowedCampaignTypes: Array<(typeof CAMPAIGN_TYPES)[number]> =
    ownershipAccountType === "BUSINESS" ? ["BUSINESS"] : [...CAMPAIGN_TYPES];

  useEffect(() => {
    if (!allowedCampaignTypes.includes(campaignType)) {
      setCampaignType(allowedCampaignTypes[0] ?? "BUSINESS");
    }
  }, [allowedCampaignTypes, campaignType]);

  const loadBase = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [clientRows, offerRows, playbookRows, presetRows] = await Promise.all([
        referenceApi.listClients(),
        offersApi.list(),
        catalogApi.listPlaybooks(),
        catalogApi.listSequencePresets()
      ]);
      setClients(clientRows);
      setOffers(offerRows);
      setPlaybooks(playbookRows);
      setPresets(presetRows);

      const nextClientId = clientId || asString(clientRows[0]?.id, "");
      const nextPlaybookId = playbookId || asString(playbookRows[0]?.id, "");
      setClientId(nextClientId);
      setPlaybookId(nextPlaybookId);
      setOfferProfileId(offerProfileId || asString(offerRows[0]?.id, ""));
      setSequencePresetId(sequencePresetId || asString(presetRows[0]?.id, ""));

      if (nextClientId) {
        const profileRows = await referenceApi.listClientProfiles(nextClientId);
        setProfiles(profileRows);
        setClientProfileId((prev) => prev || asString(profileRows[0]?.id, ""));
      }

      if (nextPlaybookId) {
        const versionRows = await catalogApi.listPlaybookVersions(nextPlaybookId);
        setVersions(versionRows);
        const approvedFirst = versionRows.find((entry) => asString(entry.status, "") === "APPROVED");
        setPlaybookVersionId((prev) => prev || asString(approvedFirst?.id, asString(versionRows[0]?.id, "")));
        setHasApprovedVersion(versionRows.some((entry) => asString(entry.status, "") === "APPROVED"));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load campaign dependencies");
    } finally {
      setLoading(false);
    }
  }, [catalogApi, clientId, offerProfileId, offersApi, playbookId, referenceApi, sequencePresetId]);

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  async function onClientChange(nextClientId: string) {
    setClientId(nextClientId);
    const profileRows = await referenceApi.listClientProfiles(nextClientId);
    setProfiles(profileRows);
    setClientProfileId(asString(profileRows[0]?.id, ""));
  }

  async function onPlaybookChange(nextPlaybookId: string) {
    setPlaybookId(nextPlaybookId);
    const versionRows = await catalogApi.listPlaybookVersions(nextPlaybookId);
    setVersions(versionRows);
    const approvedFirst = versionRows.find((entry) => asString(entry.status, "") === "APPROVED");
    setPlaybookVersionId(asString(approvedFirst?.id, asString(versionRows[0]?.id, "")));
    setHasApprovedVersion(versionRows.some((entry) => asString(entry.status, "") === "APPROVED"));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    setCreatedCampaignId(null);
    try {
      const toOptionalId = (value: string) => {
        const next = value.trim();
        return next.length > 0 ? next : undefined;
      };

      const advancedOverrides =
        campaignType === "BUSINESS" && showBusinessAdvancedOverrides
          ? {
              clientProfileId: toOptionalId(clientProfileId),
              playbookVersionId: toOptionalId(playbookVersionId),
              offerProfileId: toOptionalId(offerProfileId),
              sequencePresetId: toOptionalId(sequencePresetId)
            }
          : undefined;

      const created = await campaignsApi.create({
        campaignType,
        clientId: campaignType === "AGENCY" ? clientId : undefined,
        clientProfileId: campaignType === "AGENCY" ? clientProfileId : undefined,
        playbookVersionId: campaignType === "AGENCY" ? playbookVersionId : undefined,
        offerProfileId: campaignType === "AGENCY" ? offerProfileId : undefined,
        sequencePresetId: campaignType === "AGENCY" ? sequencePresetId : undefined,
        autoBindDefaults: campaignType === "BUSINESS",
        advancedOverrides,
        campaignName,
        icpSummary,
        handoffType,
        personalizationMode,
        launchHypothesis: launchHypothesis || undefined,
        successMetricDefinition: successMetricDefinition || undefined,
        icpDefinition: { summary: icpSummary }
      });
      const nextCreatedCampaignId = asString(created.id, "");
      setCreatedCampaignId(nextCreatedCampaignId || null);
      setNotice(`Campaign created: ${nextCreatedCampaignId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create campaign");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Create campaign</h1>
        <small>
          <Link href="/admin/campaigns">Back to campaigns</Link>
          {returnTo ? (
            <>
              {" · "}
              <a href={returnTo}>Return to launch workspace{returnStage ? ` (${returnStage})` : ""}</a>
            </>
          ) : null}
        </small>
      </header>

      <MutationStatus error={error} notice={notice} onRetry={() => void loadBase()} />
      {loading ? <p>Loading dependencies…</p> : null}

      {!loading ? (
        <form onSubmit={onSubmit} style={{ display: "grid", gap: 8, maxWidth: 760 }}>
          <label>
            Campaign type
            <select value={campaignType} onChange={(e) => setCampaignType(e.target.value as (typeof CAMPAIGN_TYPES)[number])} required>
              {allowedCampaignTypes.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
            <small style={{ display: "block", marginTop: 4 }}>
              {campaignType === "BUSINESS"
                ? "Business campaign: self-prospecting workflow, client binding is optional in UI and omitted from create payload."
                : "Agency campaign: client-facing workflow, client context is required."}
            </small>
          </label>
          <label>
            Client
            <select value={clientId} onChange={(e) => void onClientChange(e.target.value)} required={campaignType === "AGENCY"}>
              <option value="">Select client</option>
              {asArray(clients).map((row, index) => (
                <option key={asString(row.id, `client-${index}`)} value={asString(row.id, "")}>{asString(row.displayName)}</option>
              ))}
            </select>
            {campaignType === "BUSINESS" ? (
              <small style={{ display: "block", marginTop: 4 }}>
                Business campaigns are not bound to a client in the campaign contract.
              </small>
            ) : null}
          </label>
          {campaignType === "BUSINESS" ? (
            <article style={{ border: "1px solid #bfdbfe", background: "#eff6ff", borderRadius: 10, padding: 10 }}>
              <h3 style={{ marginTop: 0, marginBottom: 6 }}>Using defaults</h3>
              <small style={{ display: "block", color: "#1e3a8a" }}>
                This business campaign will auto-bind approved strategy components by policy. You can keep this simplified flow,
                or inspect/override strategy components below.
              </small>
            </article>
          ) : null}

          {campaignType === "AGENCY" ? (
            <>
              <label>
                Client profile
                <select value={clientProfileId} onChange={(e) => setClientProfileId(e.target.value)} required>
                  <option value="">Select profile</option>
                  {asArray(profiles).map((row, index) => (
                    <option key={asString(row.id, `profile-${index}`)} value={asString(row.id, "")}>{asString(row.displayLabel)}</option>
                  ))}
                </select>
              </label>
              <label>
                Offer
                <select value={offerProfileId} onChange={(e) => setOfferProfileId(e.target.value)} required>
                  <option value="">Select offer</option>
                  {asArray(offers).map((row, index) => (
                    <option key={asString(row.id, `offer-${index}`)} value={asString(row.id, "")}>
                      {asString(row.offerName)} ({asString(row.status)})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Playbook
                <select value={playbookId} onChange={(e) => void onPlaybookChange(e.target.value)} required>
                  <option value="">Select playbook</option>
                  {asArray(playbooks).map((row, index) => (
                    <option key={asString(row.id, `playbook-${index}`)} value={asString(row.id, "")}>{asString(row.name)}</option>
                  ))}
                </select>
                <small style={{ display: "block", marginTop: 4 }}>
                  <Link href={playbookId ? `/admin/playbooks/${encodeURIComponent(playbookId)}` : "/admin/playbooks"}>Open playbook detail</Link>
                </small>
              </label>
              <label>
                Playbook version
                <select value={playbookVersionId} onChange={(e) => setPlaybookVersionId(e.target.value)} required>
                  <option value="">Select version</option>
                  {asArray(versions).map((row, index) => (
                    <option key={asString(row.id, `version-${index}`)} value={asString(row.id, "")}>
                      {asString(row.versionLabel, asString(row.versionTag))} ({asString(row.status)})
                      {asString(row.status, "") === "APPROVED" ? " ★ approved" : ""}
                    </option>
                  ))}
                </select>
                {!hasApprovedVersion ? (
                  <small style={{ display: "block", marginTop: 4, color: "#7f1d1d" }}>
                    No approved version exists for this playbook. Create/approve a version before launch readiness.{" "}
                    <Link href={playbookId ? `/admin/playbooks/${encodeURIComponent(playbookId)}#step107-version-management` : "/admin/playbooks"}>
                      Open version management
                    </Link>
                  </small>
                ) : (
                  <small style={{ display: "block", marginTop: 4 }}>
                    Approved versions are marked with <strong>★ approved</strong>.
                  </small>
                )}
              </label>
              <label>
                Sequence preset
                <select value={sequencePresetId} onChange={(e) => setSequencePresetId(e.target.value)} required>
                  <option value="">Select sequence preset</option>
                  {asArray(presets).map((row, index) => (
                    <option key={asString(row.id, `preset-${index}`)} value={asString(row.id, "")}>
                      {asString(row.name)} ({asString(row.status)})
                    </option>
                  ))}
                </select>
                <small style={{ display: "block", marginTop: 4 }}>
                  Missing a suitable preset? <Link href="/admin/sequence-presets">Manage sequence presets</Link>
                </small>
              </label>
            </>
          ) : (
            <>
              <article style={{ border: "1px solid #dbeafe", borderRadius: 10, padding: 10, background: "#f8fbff" }}>
                <h3 style={{ marginTop: 0, marginBottom: 6 }}>Business launch setup (minimal input)</h3>
                <small style={{ display: "block", color: "#1f2937" }}>
                  Focus on launch intent now. Strategy dependencies stay auto-bound and can be inspected later from the launch workspace.
                </small>
              </article>
              <label>
                Target audience / lead source
                <textarea
                  value={icpSummary}
                  onChange={(e) => setIcpSummary(e.target.value)}
                  rows={3}
                  required={campaignType === "BUSINESS"}
                  placeholder="Who should this campaign target and where should leads come from?"
                />
              </label>
              <label>
                Message / offer intent
                <textarea
                  value={launchHypothesis}
                  onChange={(e) => setLaunchHypothesis(e.target.value)}
                  rows={2}
                  placeholder="Core value proposition and positioning for first outreach"
                />
              </label>
              <label>
                Sending identity
                <select value={handoffType} onChange={(e) => setHandoffType(e.target.value)} required={campaignType === "BUSINESS"}>
                  <option value="EMAIL">EMAIL</option>
                  <option value="CALL">CALL</option>
                  <option value="LINKEDIN">LINKEDIN</option>
                </select>
              </label>
              <label>
                Schedule / send rules
                <textarea
                  value={successMetricDefinition}
                  onChange={(e) => setSuccessMetricDefinition(e.target.value)}
                  rows={2}
                  placeholder="Any timing windows, send limits, or execution constraints"
                />
              </label>

              <details>
                <summary>Inspect / Override strategy components (advanced)</summary>
                <div style={{ marginTop: 8, display: "grid", gap: 8 }}>
                  <small style={{ color: "#374151" }}>
                    Optional: provide explicit strategy component IDs to override the auto-bound defaults for this business campaign.
                  </small>
                  {!showBusinessAdvancedOverrides ? (
                    <button
                      type="button"
                      onClick={() => setShowBusinessAdvancedOverrides(true)}
                      style={{ width: "fit-content" }}
                    >
                      Enable advanced overrides
                    </button>
                  ) : (
                    <small style={{ color: "#1f2937" }}>Advanced overrides enabled. Submitted values are sent via advancedOverrides.</small>
                  )}

                  {showBusinessAdvancedOverrides ? (
                    <>
                      <label>
                        Client profile override
                        <select value={clientProfileId} onChange={(e) => setClientProfileId(e.target.value)}>
                          <option value="">Auto default</option>
                          {asArray(profiles).map((row, index) => (
                            <option key={asString(row.id, `profile-${index}`)} value={asString(row.id, "")}>
                              {asString(row.displayLabel)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Offer override
                        <select value={offerProfileId} onChange={(e) => setOfferProfileId(e.target.value)}>
                          <option value="">Auto default</option>
                          {asArray(offers).map((row, index) => (
                            <option key={asString(row.id, `offer-${index}`)} value={asString(row.id, "")}>
                              {asString(row.offerName)} ({asString(row.status)})
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Playbook
                        <select value={playbookId} onChange={(e) => void onPlaybookChange(e.target.value)}>
                          <option value="">Select playbook</option>
                          {asArray(playbooks).map((row, index) => (
                            <option key={asString(row.id, `playbook-${index}`)} value={asString(row.id, "")}>
                              {asString(row.name)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Playbook version override
                        <select value={playbookVersionId} onChange={(e) => setPlaybookVersionId(e.target.value)}>
                          <option value="">Auto default</option>
                          {asArray(versions).map((row, index) => (
                            <option key={asString(row.id, `version-${index}`)} value={asString(row.id, "")}>
                              {asString(row.versionLabel, asString(row.versionTag))} ({asString(row.status)})
                              {asString(row.status, "") === "APPROVED" ? " ★ approved" : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Sequence preset override
                        <select value={sequencePresetId} onChange={(e) => setSequencePresetId(e.target.value)}>
                          <option value="">Auto default</option>
                          {asArray(presets).map((row, index) => (
                            <option key={asString(row.id, `preset-${index}`)} value={asString(row.id, "")}>
                              {asString(row.name)} ({asString(row.status)})
                            </option>
                          ))}
                        </select>
                      </label>
                      {!hasApprovedVersion ? (
                        <small style={{ color: "#7f1d1d" }}>
                          No approved playbook version is currently visible for the selected playbook.
                        </small>
                      ) : null}
                    </>
                  ) : null}
                </div>
              </details>
            </>
          )}
          <small>
            Need reusable copy assets? <Link href="/admin/templates">Manage templates</Link>
          </small>
          <label>
            Campaign name
            <input value={campaignName} onChange={(e) => setCampaignName(e.target.value)} required />
          </label>
          {campaignType === "AGENCY" ? (
            <>
              <label>
                ICP summary
                <textarea value={icpSummary} onChange={(e) => setIcpSummary(e.target.value)} required rows={3} />
              </label>
              <label>
                Handoff type
                <input value={handoffType} onChange={(e) => setHandoffType(e.target.value)} required />
              </label>
              <label>
                Launch hypothesis
                <textarea value={launchHypothesis} onChange={(e) => setLaunchHypothesis(e.target.value)} rows={2} />
              </label>
              <label>
                Success metric definition
                <textarea value={successMetricDefinition} onChange={(e) => setSuccessMetricDefinition(e.target.value)} rows={2} />
              </label>
            </>
          ) : null}
          <label>
            Personalization mode
            <select value={personalizationMode} onChange={(e) => setPersonalizationMode(e.target.value as (typeof PERSONALIZATION_MODES)[number])}>
              {PERSONALIZATION_MODES.map((mode) => (
                <option key={mode} value={mode}>{mode}</option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={submitting}>{submitting ? "Creating…" : "Create campaign"}</button>
          {createdCampaignId ? (
            <article style={{ border: "1px solid #bfdbfe", background: "#eff6ff", borderRadius: 10, padding: 10, display: "grid", gap: 6 }}>
              <strong>Next: launch workspace handoff</strong>
              <small>
                Continue setup in the launch workspace where required readiness cards and policy-promoted checks are grouped for go-live decisions.
              </small>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link href={`/admin/campaigns/${encodeURIComponent(createdCampaignId)}/launch`}>Open launch workspace</Link>
                <Link href={`/admin/campaigns/${encodeURIComponent(createdCampaignId)}/launch?stage=readiness-launch`}>
                  Jump to readiness + launch stage
                </Link>
                <Link href={`/admin/campaigns/${encodeURIComponent(createdCampaignId)}`}>Open campaign detail timeline</Link>
              </div>
            </article>
          ) : null}
        </form>
      ) : null}
    </section>
  );
}

