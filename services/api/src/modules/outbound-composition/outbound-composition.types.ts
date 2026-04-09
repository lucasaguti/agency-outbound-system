import type { CompositionContextEnvelope, OutboundCompositionMode } from "@repo/contracts";
import type { OutboundCompositionPromptBundle } from "./composition-provider";

export type PreExecutionCompositionStatus =
  | "DRAFT_PROMPT"
  | "APPROVED_FOR_EXECUTION"
  | "REJECTED_PRE_EXECUTION"
  | "EXECUTED";

export type PreExecutionLifecycleDraftInput = {
  mode: OutboundCompositionMode;
  envelope: CompositionContextEnvelope;
  promptBundle: OutboundCompositionPromptBundle;
  approvalRequired: boolean;
  riskTriggerFlags: string[];
};

