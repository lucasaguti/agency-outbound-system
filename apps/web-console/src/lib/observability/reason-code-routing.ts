import type { PreflightRunDetail, SystemHealthSnapshot } from "@/features/system-operations/api/system-operations-api";

export type ReasonActionKind =
  | "open_timeline_filtered"
  | "open_latest_preflight"
  | "open_related_panel"
  | "copy_evidence_ids"
  | "copy_reason_code";

export type ReasonAction = {
  kind: ReasonActionKind;
  label: string;
  disabled?: boolean;
  disabledReason?: string;
  panelAnchor?: string;
  timelineFilter?: {
    entityType?: string;
    entityId?: string;
    eventType?: string;
  };
};

type ReasonRouteDefinition = {
  summary: string;
  panelAnchor: string;
  timelineFilter?: {
    entityType?: string;
    eventType?: string;
  };
};

const ROUTING: Record<string, ReasonRouteDefinition> = {
  queue_backlog_warning: {
    summary: "Queue backlog warning. Review scheduler/worker events.",
    panelAnchor: "#runtime-services",
    timelineFilter: { entityType: "runtime_health", eventType: "queue" }
  },
  worker_heartbeat_stale: {
    summary: "Worker heartbeat stale. Inspect runtime heartbeat events.",
    panelAnchor: "#runtime-services",
    timelineFilter: { entityType: "runtime_health", eventType: "runtime" }
  },
  scheduler_heartbeat_stale: {
    summary: "Scheduler heartbeat stale. Inspect runtime heartbeat events.",
    panelAnchor: "#runtime-services",
    timelineFilter: { entityType: "runtime_health", eventType: "runtime" }
  },
  object_storage_unreachable: {
    summary: "Object storage unhealthy. Check dependency panel and evidence timeline.",
    panelAnchor: "#dependency-health",
    timelineFilter: { entityType: "system_ops", eventType: "dependency" }
  },
  preflight_freshness_stale: {
    summary: "Preflight freshness stale. Open latest preflight and timeline.",
    panelAnchor: "#preflight-freshness",
    timelineFilter: { entityType: "llm_preflight", eventType: "runtime.preflight" }
  },
  dns_identity_verification_failure: {
    summary: "Sending identity DNS verification failures detected. Review sending-identity DNS events.",
    panelAnchor: "#runtime-timeline",
    timelineFilter: { entityType: "sending_identity_dns", eventType: "sending_identity.dns_verify_failed" }
  },
  dns_verification_stale: {
    summary: "Sending identity DNS evidence is stale. Trigger verification and inspect timeline evidence.",
    panelAnchor: "#runtime-timeline",
    timelineFilter: { entityType: "sending_identity_dns", eventType: "sending_identity.dns_verify_started" }
  },
  dns_auth_misconfigured: {
    summary: "Sending identity auth signals are incomplete. Confirm SPF/DKIM/DMARC readiness.",
    panelAnchor: "#runtime-timeline",
    timelineFilter: { entityType: "sending_identity", eventType: "sending_identity.activation_blocked_dns" }
  },
  dns_activation_blocked: {
    summary: "Activation blocked due to DNS/auth readiness gates.",
    panelAnchor: "#runtime-timeline",
    timelineFilter: { entityType: "sending_identity", eventType: "sending_identity.activation_blocked_dns" }
  },
  dns_provisioning_repeated_failures: {
    summary: "Repeated DNS provisioning failures detected.",
    panelAnchor: "#runtime-timeline",
    timelineFilter: { entityType: "sending_identity_dns", eventType: "sending_identity.dns_provision_completed" }
  },
  sendgrid_identity_unconfigured: {
    summary: "SendGrid identity is unconfigured. Review provider provisioning/link events.",
    panelAnchor: "#runtime-timeline",
    timelineFilter: { entityType: "sending_identity", eventType: "sending_identity.provider_sendgrid_provision_requested" }
  },
  sendgrid_identity_auth_pending: {
    summary: "SendGrid authentication is pending. Inspect provider sync evidence and expected DNS records.",
    panelAnchor: "#runtime-timeline",
    timelineFilter: { entityType: "sending_identity", eventType: "sending_identity.provider_sendgrid_sync_completed" }
  },
  sendgrid_identity_auth_failed: {
    summary: "SendGrid authentication failed. Review provider sync failure evidence.",
    panelAnchor: "#runtime-timeline",
    timelineFilter: { entityType: "sending_identity", eventType: "sending_identity.provider_sendgrid_sync_failed" }
  },
  sendgrid_identity_sync_stale: {
    summary: "SendGrid provider sync is stale. Confirm latest provider sync evidence.",
    panelAnchor: "#runtime-timeline",
    timelineFilter: { entityType: "sending_identity", eventType: "sending_identity.provider_sendgrid_sync_completed" }
  },
  sendgrid_identity_activation_blocked: {
    summary: "SendGrid provider readiness blocked activation.",
    panelAnchor: "#runtime-timeline",
    timelineFilter: { entityType: "sending_identity", eventType: "sending_identity.activation_blocked_provider" }
  },
  sendgrid_identity_provider_mismatch: {
    summary: "SendGrid provider metadata mismatch detected. Inspect provider events and identity configuration.",
    panelAnchor: "#runtime-timeline",
    timelineFilter: { entityType: "sending_identity", eventType: "sending_identity.provider_sendgrid_sync_failed" }
  }
};

export function resolveReasonRoute(reasonCode: string): { summary: string; panelAnchor: string; timelineFilter?: { entityType?: string; eventType?: string } } {
  const direct = ROUTING[reasonCode];
  if (direct) return direct;
  return {
    summary: "No specialized route defined. Use generic timeline and copy actions.",
    panelAnchor: "#dependency-health"
  };
}

export function buildReasonActions(input: {
  reasonCode: string;
  health: SystemHealthSnapshot | null;
  latestPreflight: PreflightRunDetail | null;
}): ReasonAction[] {
  const route = resolveReasonRoute(input.reasonCode);
  const hasPreflight = Boolean(input.latestPreflight?.runId);
  const evidenceIds = (input.latestPreflight?.evidence ?? []).map((entry) => entry.eventId).filter(Boolean);

  const actions: ReasonAction[] = [
    {
      kind: "open_timeline_filtered",
      label: "Open timeline filtered to this reason",
      timelineFilter: {
        ...route.timelineFilter,
        entityType: route.timelineFilter?.entityType,
        eventType: route.timelineFilter?.eventType
      },
      disabled: !route.timelineFilter,
      disabledReason: route.timelineFilter ? undefined : "Timeline filter not yet mapped for this reason code"
    },
    {
      kind: "open_latest_preflight",
      label: "Open latest preflight run",
      disabled: !hasPreflight,
      disabledReason: hasPreflight ? undefined : "No preflight run available"
    },
    {
      kind: "open_related_panel",
      label: "Open related panel",
      panelAnchor: route.panelAnchor
    },
    {
      kind: "copy_evidence_ids",
      label: "Copy evidence bundle IDs",
      disabled: evidenceIds.length === 0,
      disabledReason: evidenceIds.length > 0 ? undefined : "No evidence IDs available"
    },
    {
      kind: "copy_reason_code",
      label: "Copy reason code"
    }
  ];

  return actions;
}

