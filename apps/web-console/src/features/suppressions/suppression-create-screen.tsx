"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { asString } from "@/features/admin/shared/value-utils";
import { SuppressionForm, type SuppressionFormPrefill } from "./suppression-form";

export function SuppressionCreateScreen({
  basePath,
  searchParams
}: {
  basePath: string;
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const router = useRouter();

  const prefill = useMemo<SuppressionFormPrefill>(() => {
    const read = (key: string) => {
      const value = searchParams?.[key];
      return typeof value === "string" ? value : "";
    };
    const scope = read("scope");
    const reason = read("reason");
    const typedScope = scope === "GLOBAL" || scope === "CLIENT" || scope === "CAMPAIGN" ? scope : undefined;
    const typedReason =
      reason === "HARD_BOUNCE" ||
      reason === "SPAM_COMPLAINT" ||
      reason === "DO_NOT_CONTACT" ||
      reason === "UNSUBSCRIBE" ||
      reason === "EXISTING_CUSTOMER" ||
      reason === "DUPLICATE" ||
      reason === "EXCLUDED_ACCOUNT" ||
      reason === "COOLDOWN" ||
      reason === "LEGAL_REQUEST" ||
      reason === "INVALID_EMAIL"
        ? reason
        : undefined;
    return {
      scope: typedScope,
      reason: typedReason,
      clientId: read("clientId") || undefined,
      campaignId: read("campaignId") || undefined,
      contactId: read("contactId") || undefined,
      email: read("email") || undefined,
      sourceCampaignId: read("sourceCampaignId") || undefined,
      sourceThreadId: read("sourceThreadId") || undefined
    };
  }, [searchParams]);

  return (
    <section style={{ display: "grid", gap: 12 }}>
      <header>
        <h1 style={{ margin: 0 }}>Create suppression</h1>
        <small>
          <Link href={basePath}>Back to suppressions</Link>
        </small>
      </header>

      <SuppressionForm
        mode="create"
        prefill={prefill}
        onSuccess={(saved) => {
          const id = asString(saved.id, "");
          if (id) router.push(`${basePath}/${encodeURIComponent(id)}`);
        }}
      />
    </section>
  );
}

