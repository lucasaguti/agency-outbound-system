import type { RouteSurface } from "@/lib/auth/types";

export type SearchEntityType =
  | "client"
  | "campaign"
  | "contact"
  | "account"
  | "thread"
  | "enrollment"
  | "suppression"
  | "template";

export type GlobalSearchResult = {
  id: string;
  name: string;
  type: SearchEntityType;
  status: string;
  parentReference: string;
  surface: RouteSurface;
  href: string;
};

const SEARCH_INDEX: GlobalSearchResult[] = [
  { id: "client-admin", name: "Clients", type: "client", status: "list", parentReference: "Onboarding", surface: "admin", href: "/admin/clients" },
  { id: "campaign-admin", name: "Campaigns", type: "campaign", status: "list", parentReference: "Campaigns", surface: "admin", href: "/admin/campaigns" },
  { id: "contact-admin", name: "Contacts", type: "contact", status: "list", parentReference: "Execution", surface: "admin", href: "/admin/contacts" },
  { id: "account-admin", name: "Accounts", type: "account", status: "list", parentReference: "Execution", surface: "admin", href: "/admin/accounts" },
  { id: "thread-operator", name: "Threads", type: "thread", status: "list", parentReference: "My Work", surface: "operator", href: "/operator/threads" },
  { id: "enrollment-admin", name: "Sequence Enrollments", type: "enrollment", status: "list", parentReference: "Campaigns", surface: "admin", href: "/admin/sequence-enrollments" },
  { id: "suppression-admin", name: "Suppressions", type: "suppression", status: "list", parentReference: "Safety & Ops", surface: "admin", href: "/admin/suppressions" },
  { id: "template-admin", name: "Templates", type: "template", status: "list", parentReference: "Configuration", surface: "admin", href: "/admin/templates" },
  { id: "contact-operator", name: "Contacts", type: "contact", status: "list", parentReference: "Execution", surface: "operator", href: "/operator/contacts" },
  { id: "account-operator", name: "Accounts", type: "account", status: "list", parentReference: "Execution", surface: "operator", href: "/operator/accounts" },
  { id: "campaign-client", name: "Campaigns", type: "campaign", status: "list", parentReference: "Overview", surface: "client", href: "/client/campaigns" }
];

export function searchObjects(query: string, allowedSurfaces: RouteSurface[]): GlobalSearchResult[] {
  const normalized = query.trim().toLowerCase();
  const bySurface = SEARCH_INDEX.filter((entry) => allowedSurfaces.includes(entry.surface));
  if (!normalized) {
    return bySurface.slice(0, 8);
  }

  return bySurface
    .filter((entry) => {
      const haystack = `${entry.name} ${entry.type} ${entry.status} ${entry.parentReference} ${entry.surface}`.toLowerCase();
      return haystack.includes(normalized);
    })
    .slice(0, 20);
}

