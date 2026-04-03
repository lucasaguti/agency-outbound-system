export type DetailMetadataChip = {
  label: string;
  value: string;
};

export type DetailParentContextItem = {
  label: string;
  value: string;
  href?: string;
};

export type DetailDependencyItem = {
  id: string;
  label: string;
  status: "ok" | "warn" | "blocked" | "info";
  details?: string;
  href?: string;
};

export type RelatedObjectItem = {
  type: string;
  label: string;
  href: string;
  status?: string;
};

export type NextActionItem = {
  label: string;
  reason?: string;
  href?: string;
  blocked?: boolean;
  blockers?: string[];
};

