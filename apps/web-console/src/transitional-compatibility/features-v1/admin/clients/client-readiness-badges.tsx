"use client";

import { asArray, asObject, asString } from "@/features/admin/shared/value-utils";

export type OnboardingState = "NOT_STARTED" | "IN_PROGRESS" | "BLOCKED" | "READY" | "LIVE";

function toneForState(state: OnboardingState): { bg: string; border: string; text: string } {
  if (state === "LIVE") return { bg: "#ecfeff", border: "#67e8f9", text: "#155e75" };
  if (state === "READY") return { bg: "#f0fdf4", border: "#86efac", text: "#166534" };
  if (state === "BLOCKED") return { bg: "#fff7ed", border: "#fdba74", text: "#9a3412" };
  if (state === "IN_PROGRESS") return { bg: "#fefce8", border: "#fde68a", text: "#854d0e" };
  return { bg: "#f3f4f6", border: "#d1d5db", text: "#374151" };
}

function countFromClient(client: Record<string, unknown>, key: "profiles" | "sendingIdentities" | "offers" | "campaigns"): number {
  const fromCount = asObject(client._count)[key];
  if (typeof fromCount === "number" && Number.isFinite(fromCount)) return fromCount;
  return asArray(client[key]).length;
}

export function inferOnboardingState(client: Record<string, unknown>): OnboardingState {
  const status = asString(client.status, "");
  const profiles = countFromClient(client, "profiles");
  const identities = countFromClient(client, "sendingIdentities");
  const campaigns = countFromClient(client, "campaigns");

  if (status === "INACTIVE" || status === "PAUSED") return "BLOCKED";
  if (status === "ACTIVE" && profiles > 0 && identities > 0) return "LIVE";
  if (profiles > 0 && identities > 0) return "READY";
  if (profiles > 0 || identities > 0 || campaigns > 0) return "IN_PROGRESS";
  return "NOT_STARTED";
}

export function OnboardingStateBadge({ state }: { state: OnboardingState }) {
  const tone = toneForState(state);
  return (
    <span
      style={{
        background: tone.bg,
        border: `1px solid ${tone.border}`,
        color: tone.text,
        borderRadius: 999,
        fontSize: 12,
        padding: "2px 8px",
        display: "inline-block"
      }}
    >
      {state}
    </span>
  );
}

