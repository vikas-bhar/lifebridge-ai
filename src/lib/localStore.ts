// Generic localStorage store backed by useSyncExternalStore (stable snapshots,
// no cascading setState-in-effect). Server snapshot returns the default so SSR
// never touches window.

export interface LocalStore<T> {
  subscribe(cb: () => void): () => void;
  getSnapshot(): T;
  getServerSnapshot(): T;
  set(next: T | ((prev: T) => T)): void;
  reset(): void;
}

export function createLocalStore<T>(
  key: string,
  defaultValue: T,
  opts?: { isValid?: (v: unknown) => v is T },
): LocalStore<T> {
  let cache: T | null = null;
  const listeners = new Set<() => void>();
  const isBrowser = () => typeof window !== "undefined";

  function read(): T {
    if (cache) return cache;
    if (!isBrowser()) return defaultValue;
    try {
      const raw = window.localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed !== null && opts?.isValid && !opts.isValid(parsed)) {
        cache = defaultValue;
        return cache;
      }
      cache = (parsed ?? defaultValue) as T;
      return cache;
    } catch {
      cache = defaultValue;
      return cache;
    }
  }

  function commit(next: T): void {
    cache = next;
    if (isBrowser()) {
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* private mode / quota — fail silently */
      }
    }
    listeners.forEach((l) => l());
  }

  return {
    subscribe(cb) {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    getSnapshot: read,
    getServerSnapshot: () => defaultValue,
    set(next) {
      commit(typeof next === "function" ? (next as (p: T) => T)(read()) : next);
    },
    reset() {
      commit(defaultValue);
    },
  };
}
