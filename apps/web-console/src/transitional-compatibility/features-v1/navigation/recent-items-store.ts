import type { RouteSurface } from "@/lib/auth/types";

export type RecentItem = {
  key: string;
  label: string;
  href: string;
  surface: RouteSurface;
  timestamp: number;
};

export type PinnedItem = {
  key: string;
  label: string;
  href: string;
  surface: RouteSurface;
  pinnedAt: number;
};

const RECENT_KEY = "web-console.recent-items.v1";
const PINNED_KEY = "web-console.pinned-items.v1";
const MAX_RECENT = 20;

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

export function listRecentItems(): RecentItem[] {
  return readJson<RecentItem[]>(RECENT_KEY, []);
}

export function trackRecentItem(item: Omit<RecentItem, "timestamp">): RecentItem[] {
  const current = listRecentItems();
  const next: RecentItem = { ...item, timestamp: Date.now() };
  const deduped = [next, ...current.filter((entry) => entry.key !== item.key && entry.href !== item.href)].slice(0, MAX_RECENT);
  writeJson(RECENT_KEY, deduped);
  return deduped;
}

export function listPinnedItems(): PinnedItem[] {
  return readJson<PinnedItem[]>(PINNED_KEY, []);
}

export function togglePinnedItem(item: Omit<PinnedItem, "pinnedAt">): PinnedItem[] {
  const current = listPinnedItems();
  const exists = current.find((entry) => entry.key === item.key || entry.href === item.href);
  const next = exists
    ? current.filter((entry) => entry.key !== exists.key)
    : [{ ...item, pinnedAt: Date.now() }, ...current].slice(0, MAX_RECENT);
  writeJson(PINNED_KEY, next);
  return next;
}

