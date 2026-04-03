export type DashboardStatusTone = "ok" | "warn" | "degraded" | "down" | "info";

export type DashboardPriorityItem = {
  id: string;
  title: string;
  subtitle?: string;
  status: DashboardStatusTone;
  href: string;
  metric?: string;
  dueAt?: string | null;
  actionLabel?: string;
};

export type DashboardMetric = {
  key: string;
  label: string;
  value: string;
  tone?: DashboardStatusTone;
  hint?: string;
};

export type DashboardQuickAction = {
  id: string;
  label: string;
  href: string;
  tone?: DashboardStatusTone;
};

export type DashboardChangeItem = {
  id: string;
  title: string;
  subtitle?: string;
  timestamp?: string;
  href?: string;
};

