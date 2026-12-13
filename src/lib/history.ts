// LIFEBridge AI — saved reports live in this browser (localStorage) only.
// No account/server; works fully offline. Capped to the most recent 50.
// Exposed as a small external store so the UI can use useSyncExternalStore
// (no cascading setState-in-effect, stable snapshots for SSR/hydration).

import type { CrisisAnalysis } from "@/types/crisis";

export interface SavedReport {
  id: string;
  savedAt: string; // ISO
  analysis: CrisisAnalysis;
}

const STORAGE_KEY = "lifebridge.history.v1";
const MAX = 50;

const isBrowser = () => typeof window !== "undefined";

let cache: SavedReport[] | null = null;
const listeners = new Set<() => void>();

function read(): SavedReport[] {
  if (cache) return cache;
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    cache = Array.isArray(parsed) ? (parsed as SavedReport[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function commit(next: SavedReport[]): void {
  cache = next.slice(0, MAX);
  if (isBrowser()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
    } catch {
      /* private mode / quota — fail silently */
    }
  }
  listeners.forEach((l) => l());
}

export function subscribeHistory(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

export function getHistorySnapshot(): SavedReport[] {
  return read();
}

export function getHistoryServerSnapshot(): SavedReport[] {
  return [];
}

export function saveReport(analysis: CrisisAnalysis): SavedReport {
  const item: SavedReport = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    savedAt: new Date().toISOString(),
    analysis,
  };
  commit([item, ...read()]);
  return item;
}

export function deleteReport(id: string): void {
  commit(read().filter((r) => r.id !== id));
}

export function clearHistory(): void {
  cache = [];
  if (isBrowser()) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }
  listeners.forEach((l) => l());
}
