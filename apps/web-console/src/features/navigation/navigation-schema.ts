import type { RouteSurface } from "@/lib/auth/types";

export type NavMatch = "exact" | "prefix";

export type NavItem = {
  key: string;
  label: string;
  href: string;
  surface: RouteSurface;
  group: string;
  match?: NavMatch;
  hidden?: boolean;
  supportsRecent?: boolean;
};

export type RouteMeta = {
  surface: RouteSurface;
  group: string;
  title: string;
  breadcrumbLabel: string;
  appearsInNav: boolean;
  supportsRecent: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  // Admin
  { key: "admin-home", label: "Home", href: "/admin", surface: "admin", group: "Overview", match: "exact", supportsRecent: true },
  { key: "admin-system", label: "Alerts & Health", href: "/admin/system", surface: "admin", group: "Overview", supportsRecent: true },

  { key: "admin-clients", label: "Clients", href: "/admin/clients", surface: "admin", group: "Onboarding", supportsRecent: true },
  { key: "admin-client-profiles", label: "Client Profiles", href: "/admin/client-profiles", surface: "admin", group: "Onboarding", supportsRecent: true },
  { key: "admin-sending-identities", label: "Sending Identities", href: "/admin/sending-identities", surface: "admin", group: "Onboarding", supportsRecent: true },

  { key: "admin-offers", label: "Offers", href: "/admin/offers", surface: "admin", group: "Configuration", supportsRecent: true },
  { key: "admin-playbooks", label: "Playbooks", href: "/admin/playbooks", surface: "admin", group: "Configuration", supportsRecent: true },
  { key: "admin-templates", label: "Templates", href: "/admin/templates", surface: "admin", group: "Configuration", supportsRecent: true },
  { key: "admin-sequence-presets", label: "Sequence Presets", href: "/admin/sequence-presets", surface: "admin", group: "Configuration", supportsRecent: true },

  { key: "admin-campaigns", label: "Campaigns", href: "/admin/campaigns", surface: "admin", group: "Campaigns", supportsRecent: true },
  { key: "admin-sequence-enrollments", label: "Sequence Enrollments", href: "/admin/sequence-enrollments", surface: "admin", group: "Campaigns", supportsRecent: true },
  { key: "admin-qualification", label: "Qualification / Lead Pool", href: "/admin/qualification", surface: "admin", group: "Campaigns", supportsRecent: true },

  { key: "admin-ingestion-account-runs", label: "Ingestion Runs", href: "/admin/ingestion/account-runs", surface: "admin", group: "Data & Research", supportsRecent: true },
  { key: "admin-ingestion-contact-runs", label: "Contact Discovery Runs", href: "/admin/ingestion/contact-runs", surface: "admin", group: "Data & Research", supportsRecent: true },
  { key: "admin-ingestion-research-runs", label: "Research Runs", href: "/admin/ingestion/research/runs", surface: "admin", group: "Data & Research", supportsRecent: true },
  { key: "admin-ingestion-exceptions", label: "LLM Exceptions", href: "/admin/ingestion-exceptions", surface: "admin", group: "Data & Research", supportsRecent: true },
  { key: "admin-composition", label: "Composition Workbench", href: "/admin/composition", surface: "admin", group: "Data & Research", supportsRecent: true },
  { key: "admin-sendable-summary", label: "Sendable Summary", href: "/admin/ingestion/sendable-summary", surface: "admin", group: "Data & Research", supportsRecent: true },

  { key: "admin-suppressions", label: "Suppressions", href: "/admin/suppressions", surface: "admin", group: "Safety & Ops", supportsRecent: true },
  { key: "admin-runtime-health", label: "Runtime Health", href: "/admin/system", surface: "admin", group: "Safety & Ops", supportsRecent: true },

  // Operator
  { key: "operator-home", label: "Home", href: "/operator", surface: "operator", group: "My Work", match: "exact", supportsRecent: true },
  { key: "operator-reply-queue", label: "Reply Queue", href: "/operator/reply-sla/queue", surface: "operator", group: "My Work", supportsRecent: true },
  { key: "operator-handoffs", label: "Handoffs", href: "/operator/handoffs", surface: "operator", group: "My Work", supportsRecent: true },
  { key: "operator-manual-review", label: "Manual Review", href: "/operator/manual-review", surface: "operator", group: "My Work", supportsRecent: true },
  { key: "operator-sla-risk", label: "SLA At Risk", href: "/operator/reply-sla/risk", surface: "operator", group: "My Work", supportsRecent: true },
  { key: "operator-exceptions", label: "Exceptions", href: "/operator/ingestion-exceptions", surface: "operator", group: "My Work", supportsRecent: true },

  { key: "operator-threads", label: "Threads", href: "/operator/threads", surface: "operator", group: "Execution", supportsRecent: true },
  { key: "operator-contacts", label: "Contacts", href: "/operator/contacts", surface: "operator", group: "Execution", supportsRecent: true },
  { key: "operator-accounts", label: "Accounts", href: "/operator/accounts", surface: "operator", group: "Execution", supportsRecent: true },
  { key: "operator-ingestion-runs", label: "Ingestion Runs", href: "/operator/ingestion/account-runs", surface: "operator", group: "Research & Intake", supportsRecent: true },
  { key: "operator-research-runs", label: "Research Runs", href: "/operator/ingestion/research/runs", surface: "operator", group: "Research & Intake", supportsRecent: true },
  { key: "operator-sendable-summary", label: "Sendable Summary", href: "/operator/ingestion/sendable-summary", surface: "operator", group: "Research & Intake", supportsRecent: true },
  { key: "operator-llm-exception-queue", label: "LLM Exception Queue", href: "/operator/ingestion-exceptions", surface: "operator", group: "Research & Intake", supportsRecent: true },
  { key: "operator-composition", label: "Composition Workbench", href: "/operator/composition", surface: "operator", group: "Research & Intake", supportsRecent: true },

  { key: "operator-runtime-health", label: "Runtime Health", href: "/operator/system", surface: "operator", group: "Monitoring", supportsRecent: true },
  { key: "operator-suppressions", label: "Read-Only Suppressions", href: "/operator/suppressions", surface: "operator", group: "Monitoring", supportsRecent: true },

  // Client
  { key: "client-home", label: "Home", href: "/client", surface: "client", group: "Overview", match: "exact", supportsRecent: true },
  { key: "client-campaigns", label: "Campaigns", href: "/client/campaigns", surface: "client", group: "Overview", supportsRecent: true },
  { key: "client-reports", label: "Reports", href: "/client/reports", surface: "client", group: "Overview", supportsRecent: true },
  { key: "client-handoffs", label: "Handoffs", href: "/client/handoffs", surface: "client", group: "Overview", supportsRecent: true },

  // Hidden detail routes for breadcrumb/recent support
  { key: "admin-campaign-detail", label: "Campaign Detail", href: "/admin/campaigns/", surface: "admin", group: "Campaigns", match: "prefix", hidden: true, supportsRecent: true },
  { key: "admin-client-detail", label: "Client Detail", href: "/admin/clients/", surface: "admin", group: "Onboarding", match: "prefix", hidden: true, supportsRecent: true },
  { key: "admin-composition-run-detail", label: "Composition Run Detail", href: "/admin/composition/runs/", surface: "admin", group: "Data & Research", match: "prefix", hidden: true, supportsRecent: true },
  { key: "operator-thread-detail", label: "Thread Detail", href: "/operator/threads/", surface: "operator", group: "Execution", match: "prefix", hidden: true, supportsRecent: true },
  { key: "operator-composition-run-detail", label: "Composition Run Detail", href: "/operator/composition/runs/", surface: "operator", group: "Research & Intake", match: "prefix", hidden: true, supportsRecent: true },
  { key: "client-report-detail", label: "Report Detail", href: "/client/reports/", surface: "client", group: "Overview", match: "prefix", hidden: true, supportsRecent: true }
];

export function getNavItemsForSurface(surface: RouteSurface): NavItem[] {
  return NAV_ITEMS.filter((item) => item.surface === surface && !item.hidden);
}

export function isNavItemActive(item: NavItem, pathname: string): boolean {
  const mode = item.match ?? "prefix";
  if (mode === "exact") {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function getRouteMeta(pathname: string): RouteMeta | null {
  const candidates = NAV_ITEMS.filter((item) => {
    const mode = item.match ?? "prefix";
    if (mode === "exact") {
      return pathname === item.href;
    }
    return pathname === item.href || pathname.startsWith(item.href);
  }).sort((a, b) => b.href.length - a.href.length);

  const winner = candidates[0];
  if (!winner) {
    return null;
  }

  return {
    surface: winner.surface,
    group: winner.group,
    title: winner.label,
    breadcrumbLabel: winner.label,
    appearsInNav: !winner.hidden,
    supportsRecent: Boolean(winner.supportsRecent)
  };
}

export function getBreadcrumbs(pathname: string): Array<{ label: string; href: string }> {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) {
    return [];
  }

  const crumbs: Array<{ label: string; href: string }> = [];
  let partial = "";
  for (const part of parts) {
    partial += `/${part}`;
    const meta = getRouteMeta(partial);
    crumbs.push({
      label: meta?.breadcrumbLabel ?? humanizeSegment(part),
      href: partial
    });
  }

  return dedupeCrumbs(crumbs);
}

function dedupeCrumbs(items: Array<{ label: string; href: string }>) {
  const out: Array<{ label: string; href: string }> = [];
  for (const item of items) {
    const prev = out[out.length - 1];
    if (!prev || prev.href !== item.href) {
      out.push(item);
    }
  }
  return out;
}

function humanizeSegment(segment: string): string {
  if (/^[a-z0-9]{10,}$/.test(segment)) {
    return "Detail";
  }

  return segment
    .split("-")
    .map((token) => token.charAt(0).toUpperCase() + token.slice(1))
    .join(" ");
}

